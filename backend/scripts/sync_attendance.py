import shotgun_api3
import psycopg2
import psycopg2.extras
import os
import sys
from datetime import datetime, timedelta

SG_URL = os.getenv('SG_URL', '')
SG_SCRIPT = os.getenv('SG_SCRIPT_NAME', '')
SG_KEY = os.getenv('SG_SCRIPT_KEY', '')
DB_HOST = os.getenv('DB_HOST', 'localhost')
DB_PORT = os.getenv('DB_PORT', '5432')
DB_NAME = os.getenv('DB_NAME', 'rcvfx_feedback')
DB_USER = os.getenv('DB_USER', 'nilesh')
DB_PASSWORD = os.getenv('DB_PASSWORD', '')

def get_sg():
    return shotgun_api3.Shotgun(SG_URL, SG_SCRIPT, SG_KEY)

def get_db():
    return psycopg2.connect(host=DB_HOST, port=DB_PORT, dbname=DB_NAME, user=DB_USER, password=DB_PASSWORD)

def sync_attendance(month=None, year=None):
    """Sync attendance data for a given month/year. Defaults to current month."""
    if not month:
        month = datetime.now().month
    if not year:
        year = datetime.now().year

    # Calculate date range
    start_date = f"{year}-{month:02d}-01"
    if month == 12:
        end_date = f"{year + 1}-01-01"
    else:
        end_date = f"{year}-{month + 1:02d}-01"

    print(f"\n🔄 Syncing attendance for {datetime(year, month, 1).strftime('%B %Y')}")
    print(f"   Date range: {start_date} to {end_date}")
    print("-" * 50)

    sg = get_sg()
    conn = get_db()
    cursor = conn.cursor()

    # Get SG user ID to DB user ID mapping
    cursor.execute('SELECT "sgId", id, username FROM users WHERE "sgId" IS NOT NULL AND "isActive" = true')
    sg_to_db = {row[0]: {'db_id': row[1], 'username': row[2]} for row in cursor.fetchall()}
    print(f"  Active users in DB: {len(sg_to_db)}")

    # Fetch attendance records from ShotGrid
    print("  Fetching from ShotGrid...")
    records = sg.find('CustomNonProjectEntity02',
        [
            ['sg_date', 'greater_than', start_date],
            ['sg_date', 'less_than', end_date],
            ['sg_user_name', 'is_not', None]
        ],
        [
            'sg_user_name', 'sg_date',
            'sg_bio_in', 'sg_last_bio_out',
            'sg_corrective_in_time', 'sg_corrective_out_time',
            'sg_corrective_work_hours',
            'sg_attendance_hrs', 'sg_total_working_hours',
            'sg_logged_hours', 'sg_ideal_hours', 'sg_mandays_gained'
        ],
        order=[{'field_name': 'sg_date', 'direction': 'asc'}]
    )
    print(f"  Found {len(records)} attendance records")

    # Group by user
    user_data = {}
    for rec in records:
        sg_user = rec.get('sg_user_name')
        if not sg_user or sg_user['id'] not in sg_to_db:
            continue

        sg_uid = sg_user['id']
        if sg_uid not in user_data:
            user_data[sg_uid] = {
                'days': {},
                'total_attendance_mins': 0,
                'total_corrective_mins': 0,
                'total_logged_mins': 0,
                'total_mandays': 0.0
            }

        date = rec.get('sg_date', '')
        if not date:
            continue

        # Use corrective hours if available, otherwise attendance hours
        corrective_mins = rec.get('sg_corrective_work_hours') or 0
        attendance_mins = rec.get('sg_attendance_hrs') or 0
        logged_mins = rec.get('sg_logged_hours') or 0
        mandays = rec.get('sg_mandays_gained') or 0.0

        # Get in/out times (prefer corrective, fall back to bio)
        in_time = rec.get('sg_corrective_in_time') or rec.get('sg_bio_in')
        out_time = rec.get('sg_corrective_out_time') or rec.get('sg_last_bio_out')

        # Calculate working hours for this entry
        work_mins = corrective_mins if corrective_mins > 0 else attendance_mins

        # Store per-day data (handle multiple entries per day)
        if date not in user_data[sg_uid]['days']:
            user_data[sg_uid]['days'][date] = {
                'entries': [],
                'total_mins': 0
            }

        entry = {
            'in_time': str(in_time) if in_time else None,
            'out_time': str(out_time) if out_time else None,
            'work_mins': work_mins,
            'logged_mins': logged_mins
        }
        user_data[sg_uid]['days'][date]['entries'].append(entry)
        user_data[sg_uid]['days'][date]['total_mins'] += work_mins

        user_data[sg_uid]['total_attendance_mins'] += work_mins
        user_data[sg_uid]['total_logged_mins'] += logged_mins
        user_data[sg_uid]['total_mandays'] += mandays

    print(f"  Processed data for {len(user_data)} users")

    # Calculate working days in the month (exclude Sundays)
    from calendar import monthrange
    total_days_in_month = monthrange(year, month)[1]
    working_days = 0
    for day in range(1, total_days_in_month + 1):
        d = datetime(year, month, day)
        if d.weekday() != 6:  # 6 = Sunday
            working_days += 1

    # Save to database
    saved = 0
    for sg_uid, data in user_data.items():
        db_id = sg_to_db[sg_uid]['db_id']
        days_present = len(data['days'])
        days_absent = working_days - days_present
        if days_absent < 0:
            days_absent = 0

        total_hours = round(data['total_attendance_mins'] / 60, 2)
        avg_hours = round(total_hours / days_present, 2) if days_present > 0 else 0

        cursor.execute("""
            INSERT INTO attendance_summary ("userId", month, year,
                "totalWorkingDays", "daysPresent", "daysAbsent",
                "totalHoursWorked", "avgHoursPerDay",
                "lastSyncedAt", "createdAt", "updatedAt")
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, NOW(), NOW(), NOW())
            ON CONFLICT ("userId", month, year) DO UPDATE SET
                "totalWorkingDays" = EXCLUDED."totalWorkingDays",
                "daysPresent" = EXCLUDED."daysPresent",
                "daysAbsent" = EXCLUDED."daysAbsent",
                "totalHoursWorked" = EXCLUDED."totalHoursWorked",
                "avgHoursPerDay" = EXCLUDED."avgHoursPerDay",
                "lastSyncedAt" = NOW(),
                "updatedAt" = NOW()
        """, (db_id, month, year, working_days, days_present, days_absent,
              total_hours, avg_hours))
        saved += 1

    conn.commit()
    print(f"  ✅ Saved attendance summary for {saved} users")

    # Print summary
    print(f"\n{'='*50}")
    print(f"📊 ATTENDANCE SUMMARY — {datetime(year, month, 1).strftime('%B %Y')}")
    print(f"{'='*50}")
    print(f"Working days in month: {working_days}")
    print(f"Users with attendance: {saved}")

    # Top 5 by hours
    cursor.execute("""
        SELECT u."firstName" || ' ' || u."lastName" as name, u.department,
               a."daysPresent", a."totalHoursWorked", a."avgHoursPerDay"
        FROM attendance_summary a
        JOIN users u ON a."userId" = u.id
        WHERE a.month = %s AND a.year = %s
        ORDER BY a."totalHoursWorked" DESC
        LIMIT 5
    """, (month, year))
    top = cursor.fetchall()
    if top:
        print(f"\nTop 5 by hours worked:")
        for t in top:
            print(f"  {t[0]} ({t[1]}): {t[2]} days, {t[3]}h total, {t[4]}h/day avg")

    print(f"{'='*50}")
    conn.close()

def main():
    print(f"🔄 Attendance Sync Started at {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")

    # Parse arguments
    month = None
    year = None
    if len(sys.argv) >= 3:
        month = int(sys.argv[1])
        year = int(sys.argv[2])
    elif len(sys.argv) == 2:
        if sys.argv[1] == 'all':
            # Sync last 3 months
            now = datetime.now()
            for i in range(3):
                m = now.month - i
                y = now.year
                if m <= 0:
                    m += 12
                    y -= 1
                sync_attendance(m, y)
            print(f"\n✅ All syncs completed!")
            sys.exit(0)

    sync_attendance(month, year)
    print(f"\n✅ Sync completed!")

if __name__ == '__main__':
    main()

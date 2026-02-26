import shotgun_api3
import psycopg2
import psycopg2.extras
import os
import sys
from datetime import datetime

# Configuration
SG_URL = os.getenv('SG_URL', '')
SG_SCRIPT = os.getenv('SG_SCRIPT_NAME', '')
SG_KEY = os.getenv('SG_SCRIPT_KEY', '')
DB_HOST = os.getenv('DB_HOST', 'localhost')
DB_PORT = os.getenv('DB_PORT', '5432')
DB_NAME = os.getenv('DB_NAME', 'rcvfx_feedback')
DB_USER = os.getenv('DB_USER', 'nilesh')
DB_PASSWORD = os.getenv('DB_PASSWORD', '')
def get_sg_connection():
    return shotgun_api3.Shotgun(SG_URL, SG_SCRIPT, SG_KEY)

def get_db_connection():
    return psycopg2.connect(
        host=DB_HOST, port=DB_PORT, dbname=DB_NAME,
        user=DB_USER, password=DB_PASSWORD
    )

def map_designation_to_hierarchy(designation, sg_role, permission_group):
    designation_lower = (designation or '').lower()
    permission_lower = (permission_group or '').lower()

    if any(x in designation_lower for x in ['head -', 'head of', 'cco', 'chief']):
        return 1, 'cco'
    if any(x in designation_lower for x in ['associate head']):
        return 3, 'supervisor'
    if any(x in designation_lower for x in ['line producer', 'deparment line producer']):
        return 2, 'line_producer'
    if any(x in designation_lower for x in ['production coordinator', 'department producer', 'senior production']):
        return 3, 'prod_coordinator'
    if any(x in designation_lower for x in ['department manager', 'manager']):
        if 'assistant' not in designation_lower:
            return 3, 'supervisor'
    if 'manager' in permission_lower or 'lead' in permission_lower:
        return 5, 'team_lead'
    return 7, 'artist'

def sync_departments(sg, cursor):
    print("📁 Syncing departments...")
    departments = sg.find('Department', [], ['name', 'id'])
    for dept in departments:
        cursor.execute("""
            INSERT INTO departments (name, "sgId", "isActive", "createdAt", "updatedAt")
            VALUES (%s, %s, true, NOW(), NOW())
            ON CONFLICT (name) DO UPDATE SET "sgId" = %s, "updatedAt" = NOW()
        """, (dept['name'], dept['id'], dept['id']))
    print(f"  ✅ {len(departments)} departments synced")
    return {d['id']: d['name'] for d in departments}

def sync_users(sg, cursor):
    print("👥 Fetching users from ShotGrid...")

    sg_users = sg.find('HumanUser',
        [['sg_active_user', 'is', 'Active']],
        [
            'login', 'name', 'email', 'department',
            'sg_designation', 'sg_role', 'sg_team_lead',
            'sg_coordinator', 'sg_link_coordinator',
            'permission_rule_set', 'sg_is_artist', 'sg_is_reviewer',
            'firstname', 'lastname', 'sg_emp_id', 'sg_shift_info'
        ]
    )

    print(f"  Found {len(sg_users)} active users in ShotGrid")

    # Get existing users from DB
    cursor.execute('SELECT username, id FROM users')
    existing_users = {row[0]: row[1] for row in cursor.fetchall()}

    created = 0
    updated = 0
    skipped = 0
    sg_id_to_db_id = {}

    for sg_user in sg_users:
        login = sg_user.get('login', '')
        if not login:
            skipped += 1
            continue

        dept_name = ''
        if sg_user.get('department') and isinstance(sg_user['department'], dict):
            dept_name = sg_user['department'].get('name', '')

        designation = sg_user.get('sg_designation', '') or ''
        sg_role = sg_user.get('sg_role', '') or ''
        perm_group = ''
        if sg_user.get('permission_rule_set') and isinstance(sg_user['permission_rule_set'], dict):
            perm_group = sg_user['permission_rule_set'].get('name', '')

        hierarchy_level, app_role = map_designation_to_hierarchy(designation, sg_role, perm_group)

        firstname = (sg_user.get('firstname', '') or '').strip()
        lastname = (sg_user.get('lastname', '') or '').strip()
        email = sg_user.get('email', '') or ''

        if firstname:
            firstname = firstname[0].upper() + firstname[1:] if len(firstname) > 1 else firstname.upper()
        else:
            firstname = login.split('.')[0].capitalize()
        if lastname:
            lastname = lastname[0].upper() + lastname[1:] if len(lastname) > 1 else lastname.upper()

        if login in existing_users:
            # Update existing user
            cursor.execute("""
                UPDATE users SET
                    "sgId" = %s, email = %s, "firstName" = %s, "lastName" = %s,
                    department = %s, designation = %s, "hierarchyLevel" = %s,
                    "isActive" = true, "lastSyncedAt" = NOW(), "updatedAt" = NOW()
                WHERE username = %s
                RETURNING id
            """, (sg_user['id'], email, firstname, lastname,
                  dept_name, designation, hierarchy_level, login))
            result = cursor.fetchone()
            if result:
                sg_id_to_db_id[sg_user['id']] = result[0]
            updated += 1
        else:
            # Create new user
            cursor.execute("""
                INSERT INTO users (username, "sgId", email, "firstName", "lastName",
                    department, designation, "hierarchyLevel", "appRole",
                    "isActive", "lastSyncedAt", "createdAt", "updatedAt")
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, true, NOW(), NOW(), NOW())
                RETURNING id
            """, (login, sg_user['id'], email, firstname, lastname,
                  dept_name, designation, hierarchy_level, app_role))
            result = cursor.fetchone()
            if result:
                sg_id_to_db_id[sg_user['id']] = result[0]
            created += 1

    print(f"  ✅ Created: {created}, Updated: {updated}, Skipped: {skipped}")
    return sg_users, sg_id_to_db_id

def set_reporting_relationships(sg_users, sg_id_to_db_id, cursor):
    print("🔗 Setting reporting relationships...")

    # Also get DB IDs for users not in sg_id_to_db_id
    cursor.execute('SELECT "sgId", id FROM users WHERE "sgId" IS NOT NULL')
    all_sg_to_db = {row[0]: row[1] for row in cursor.fetchall()}
    all_sg_to_db.update(sg_id_to_db_id)

    updated = 0
    for sg_user in sg_users:
        login = sg_user.get('login', '')
        if not login:
            continue

        team_leads = sg_user.get('sg_team_lead', []) or []

        reporting_to_sg_id = None
        for tl in team_leads:
            if tl['id'] != sg_user['id']:
                reporting_to_sg_id = tl['id']
                break

        if reporting_to_sg_id and reporting_to_sg_id in all_sg_to_db:
            reporting_to_db_id = all_sg_to_db[reporting_to_sg_id]
            cursor.execute("""
                UPDATE users SET "reportingToId" = %s, "updatedAt" = NOW()
                WHERE username = %s AND ("reportingToId" IS NULL OR "reportingToId" != %s)
            """, (reporting_to_db_id, login, reporting_to_db_id))
            if cursor.rowcount > 0:
                updated += 1

    print(f"  ✅ {updated} reporting relationships updated")

def deactivate_missing_users(synced_sg_ids, cursor):
    print("🔒 Deactivating missing users...")
    if synced_sg_ids:
        placeholders = ','.join(['%s'] * len(synced_sg_ids))
        cursor.execute(f"""
            UPDATE users SET "isActive" = false, "updatedAt" = NOW()
            WHERE "sgId" IS NOT NULL
            AND "sgId" NOT IN ({placeholders})
            AND "isActive" = true
            AND "appRole" NOT IN ('super_admin', 'hr')
        """, list(synced_sg_ids))
        print(f"  ✅ Deactivated {cursor.rowcount} users")

def print_summary(cursor):
    cursor.execute("SELECT COUNT(*) FROM users WHERE \"isActive\" = true")
    total = cursor.fetchone()[0]

    cursor.execute("""
        SELECT "appRole", COUNT(*) as count
        FROM users WHERE "isActive" = true
        GROUP BY "appRole" ORDER BY count DESC
    """)
    roles = cursor.fetchall()

    cursor.execute("""
        SELECT department, COUNT(*) as count
        FROM users WHERE "isActive" = true AND department != '' AND department IS NOT NULL
        GROUP BY department ORDER BY count DESC
    """)
    depts = cursor.fetchall()

    cursor.execute("""
        SELECT COUNT(*) FROM users
        WHERE "isActive" = true AND "reportingToId" IS NOT NULL
    """)
    with_leads = cursor.fetchone()[0]

    print("\n" + "="*50)
    print("📊 SYNC SUMMARY")
    print("="*50)
    print(f"Total active users: {total}")
    print(f"Users with team leads: {with_leads}")
    print(f"\nBy Role:")
    for r in roles:
        print(f"  {r[0]}: {r[1]}")
    print(f"\nBy Department (top 15):")
    for d in depts[:15]:
        print(f"  {d[0]}: {d[1]}")
    if len(depts) > 15:
        print(f"  ... and {len(depts) - 15} more")
    print("="*50)

def main():
    print(f"\n🔄 ShotGrid Sync Started at {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print("-"*50)

    try:
        sg = get_sg_connection()
        conn = get_db_connection()
        cursor = conn.cursor()

        sync_departments(sg, cursor)
        conn.commit()

        sg_users, sg_id_to_db_id = sync_users(sg, cursor)
        conn.commit()

        set_reporting_relationships(sg_users, sg_id_to_db_id, cursor)
        conn.commit()

        deactivate_missing_users(set(sg_id_to_db_id.keys()), cursor)
        conn.commit()

        print_summary(cursor)

        conn.close()
        print(f"\n✅ Sync completed successfully!")
        sys.exit(0)

    except Exception as e:
        print(f"\n❌ Sync failed: {str(e)}")
        import traceback
        traceback.print_exc()
        sys.exit(1)

if __name__ == '__main__':
    main()

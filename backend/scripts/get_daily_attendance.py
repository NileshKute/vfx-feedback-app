import shotgun_api3
import os
import sys
import json
from datetime import datetime

SG_URL = os.getenv('SG_URL', '')
SG_SCRIPT = os.getenv('SG_SCRIPT_NAME', '')
SG_KEY = os.getenv('SG_SCRIPT_KEY', '')

def get_daily_attendance(sg_user_id, month, year):
    sg = shotgun_api3.Shotgun(SG_URL, SG_SCRIPT, SG_KEY)

    start_date = f"{year}-{month:02d}-01"
    if month == 12:
        end_date = f"{year + 1}-01-01"
    else:
        end_date = f"{year}-{month + 1:02d}-01"

    records = sg.find('CustomNonProjectEntity02',
        [
            ['sg_user_name', 'is', {'type': 'HumanUser', 'id': sg_user_id}],
            ['sg_date', 'greater_than', start_date],
            ['sg_date', 'less_than', end_date]
        ],
        [
            'sg_date', 'sg_bio_in', 'sg_last_bio_out',
            'sg_corrective_in_time', 'sg_corrective_out_time',
            'sg_corrective_work_hours', 'sg_attendance_hrs',
            'sg_logged_hours', 'sg_ideal_hours', 'sg_mandays_gained',
            'sg_total_working_hours', 'sg_actuals'
        ],
        order=[{'field_name': 'sg_date', 'direction': 'asc'}]
    )

    daily_data = []
    for rec in records:
        date = rec.get('sg_date', '')
        
        # Get in/out times
        bio_in = rec.get('sg_corrective_in_time') or rec.get('sg_bio_in')
        bio_out = rec.get('sg_corrective_out_time') or rec.get('sg_last_bio_out')

        in_time_str = ''
        out_time_str = ''
        if bio_in:
            in_time_str = bio_in.strftime('%I:%M %p')
        if bio_out:
            out_time_str = bio_out.strftime('%I:%M %p')

        # Calculate hours
        corrective_mins = rec.get('sg_corrective_work_hours') or 0
        attendance_mins = rec.get('sg_attendance_hrs') or 0
        work_mins = corrective_mins if corrective_mins > 0 else attendance_mins
        work_hours = round(work_mins / 60, 2)

        logged_mins = rec.get('sg_logged_hours') or 0
        logged_hours = round(logged_mins / 60, 2)

        mandays = rec.get('sg_mandays_gained') or 0

        daily_data.append({
            'date': date,
            'inTime': in_time_str,
            'outTime': out_time_str,
            'workHours': work_hours,
            'loggedHours': logged_hours,
            'attendanceMins': work_mins,
            'mandays': mandays
        })

    result = {
        'dailyRecords': daily_data,
        'totalDays': len(daily_data),
        'month': month,
        'year': year
    }

    print(json.dumps(result))

if __name__ == '__main__':
    sg_user_id = int(sys.argv[1])
    month = int(sys.argv[2])
    year = int(sys.argv[3])
    get_daily_attendance(sg_user_id, month, year)

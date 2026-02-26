import shotgun_api3
import os

SG_URL = "https://rcvfx.shotgunstudio.com"
SG_SCRIPT = "shotgrid_api"
SG_KEY = "c#u1skmrlnlptjcenbTnqhjrt"



sg = shotgun_api3.Shotgun(SG_URL, SG_SCRIPT, SG_KEY)

# Get 10 recent attendance records with all relevant fields
print("=== RECENT ATTENDANCE RECORDS ===\n")
records = sg.find('CustomNonProjectEntity02',
    [['sg_date', 'is_not', None]],
    [
        'code', 'sg_user_name', 'sg_date',
        'sg_ideal_hours', 'sg_logged_hours', 'sg_mandays_gained',
        'sg_corrective_in_time', 'sg_corrective_out_time', 'sg_corrective_work_hours',
        'sg_bio_in', 'sg_last_bio_out',
        'sg_attendance_hrs', 'sg_total_hours', 'sg_total_working_hours',
        'sg_actuals', 'sg_face_name', 'sg_access_min'
    ],
    order=[{'field_name': 'sg_date', 'direction': 'desc'}],
    limit=10
)

for r in records:
    filtered = {k: v for k, v in r.items() if v is not None and v != '' and v != [] and k != 'type'}
    print(filtered)
    print()

# Get records for a specific user
print("\n=== NILESH KUTE RECORDS (last 5 days) ===\n")
try:
    records2 = sg.find('CustomNonProjectEntity02',
        [['sg_user_name', 'name_contains', 'Nilesh']],
        [
            'code', 'sg_user_name', 'sg_date',
            'sg_ideal_hours', 'sg_logged_hours', 'sg_mandays_gained',
            'sg_corrective_in_time', 'sg_corrective_out_time', 'sg_corrective_work_hours',
            'sg_bio_in', 'sg_last_bio_out',
            'sg_attendance_hrs', 'sg_total_hours', 'sg_total_working_hours',
            'sg_actuals'
        ],
        order=[{'field_name': 'sg_date', 'direction': 'desc'}],
        limit=5
    )
    for r in records2:
        filtered = {k: v for k, v in r.items() if v is not None and v != '' and v != [] and k != 'type'}
        print(filtered)
        print()
except Exception as e:
    print(f"Error: {e}")

# Check sg_user_name field type
print("\n=== sg_user_name field info ===")
fields = sg.schema_field_read('CustomNonProjectEntity02')
user_field = fields.get('sg_user_name', {})
print(f"Type: {user_field.get('data_type', {}).get('value', 'unknown')}")
print(f"Name: {user_field.get('name', {}).get('value', 'unknown')}")
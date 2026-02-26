import shotgun_api3

# Replace these with your actual values
SG_URL = "https://rcvfx.shotgunstudio.com"
SG_SCRIPT = "shotgrid_api"
SG_KEY = "c#u1skmrlnlptjcenbTnqhjrt"

sg = shotgun_api3.Shotgun(SG_URL, SG_SCRIPT, SG_KEY)

# Get all fields on HumanUser entity
fields = sg.schema_field_read('HumanUser')
print("=== ALL PEOPLE FIELDS ===\n")
for field_name, field_info in sorted(fields.items()):
    print(f"{field_name}: {field_info['data_type']['value']} - {field_info['name']['value']}")

# Get 3 sample users
print("\n\n=== SAMPLE USERS (3) ===\n")
users = sg.find('HumanUser', 
    [['sg_status_list', 'is', 'act']], 
    ['login', 'name', 'email', 'department', 'sg_status_list', 'permission_rule_set'],
    limit=3
)
for u in users:
    print(u)

# Get departments
print("\n\n=== DEPARTMENTS ===\n")
depts = sg.find('Department', [], ['name', 'id'])
for d in depts:
    print(d)

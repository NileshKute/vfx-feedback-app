import shotgun_api3

SG_URL = "https://rcvfx.shotgunstudio.com"
SG_SCRIPT = "shotgrid_api"
SG_KEY = "c#u1skmrlnlptjcenbTnqhjrt"

sg = shotgun_api3.Shotgun(SG_URL, SG_SCRIPT, SG_KEY)

# Get 10 users with hierarchy fields
print("=== USERS WITH HIERARCHY ===\n")
users = sg.find('HumanUser',
    [['sg_status_list', 'is', 'act']],
    ['login', 'name', 'email', 'department', 'sg_designation', 'sg_role',
     'sg_team_lead', 'sg_coordinator', 'sg_link_coordinator',
     'permission_rule_set', 'sg_is_artist', 'sg_is_reviewer',
     'firstname', 'lastname', 'sg_emp_id', 'sg_shift_info'],
    limit=10
)
for u in users:
    print(u)
    print()

# Get distinct sg_designation values
print("\n=== DESIGNATION VALUES ===\n")
all_users = sg.find('HumanUser',
    [['sg_status_list', 'is', 'act']],
    ['sg_designation', 'sg_role'],
)
designations = set()
roles = set()
for u in all_users:
    if u.get('sg_designation'):
        designations.add(u['sg_designation'])
    if u.get('sg_role'):
        roles.add(u['sg_role'])

print("Designations:", sorted(designations))
print("\nRoles:", sorted(roles))
print("\nTotal active users:", len(all_users))

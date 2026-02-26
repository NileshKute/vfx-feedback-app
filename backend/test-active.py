import shotgun_api3
import os
SG_URL = "https://rcvfx.shotgunstudio.com"
SG_SCRIPT = "shotgrid_api"
SG_KEY = "c#u1skmrlnlptjcenbTnqhjrt"

sg = shotgun_api3.Shotgun(SG_URL, SG_SCRIPT, SG_KEY)

# Check distinct values of sg_active_user
users = sg.find('HumanUser', [], ['login', 'name', 'sg_active_user', 'sg_status_list'], limit=60)

print("=== sg_active_user VALUES ===\n")
values = set()
for u in users:
    val = u.get('sg_active_user')
    values.add(val)
    print(f"{u['name']}: sg_active_user={val}, sg_status_list={u['sg_status_list']}")

print(f"\nDistinct sg_active_user values: {sorted(values, key=str)}")

# Count by sg_active_user
all_users = sg.find('HumanUser', [], ['sg_active_user'])
counts = {}
for u in all_users:
    val = str(u.get('sg_active_user', 'None'))
    counts[val] = counts.get(val, 0) + 1
print(f"\nCounts: {counts}")

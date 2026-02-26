import shotgun_api3
import psycopg2
import os

SG_URL = "https://rcvfx.shotgunstudio.com"
SG_SCRIPT = "shotgrid_api"
SG_KEY = "c#u1skmrlnlptjcenbTnqhjrt"
sg = shotgun_api3.Shotgun(SG_URL, SG_SCRIPT, SG_KEY)

users = sg.find('HumanUser',
    [['sg_active_user', 'is', 'Active']],
    ['login', 'name', 'sg_designation'],
    limit=5
)

print(f"Total users from SG query: {len(users)}")
for u in users:
    print(f"  login='{u.get('login')}', name='{u.get('name')}'")

# Check DB
conn = psycopg2.connect(
    host=os.getenv('DB_HOST', 'localhost'),
    port=os.getenv('DB_PORT', '5432'),
    dbname=os.getenv('DB_NAME', 'rcvfx_feedback'),
    user=os.getenv('DB_USER', 'nilesh'),
    password=os.getenv('DB_PASSWORD', '')
)
cursor = conn.cursor()
cursor.execute("SELECT count(*) FROM users")
print(f"\nDB users count: {cursor.fetchone()[0]}")
cursor.execute("SELECT username FROM users LIMIT 10")
print("DB usernames:", [r[0] for r in cursor.fetchall()])
conn.close()

# Count total
all_users = sg.find('HumanUser',
    [['sg_active_user', 'is', 'Active']],
    ['login'],
)
print(f"\nTotal SG active users: {len(all_users)}")
logins_with_value = [u for u in all_users if u.get('login')]
print(f"Users with login value: {len(logins_with_value)}")
logins_empty = [u for u in all_users if not u.get('login')]
print(f"Users without login: {len(logins_empty)}")
if logins_empty:
    print("First 3 without login:")
    for u in logins_empty[:3]:
        print(f"  id={u['id']}, name={u.get('name', 'N/A')}")

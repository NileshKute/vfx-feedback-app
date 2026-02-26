import shotgun_api3
import os

SG_URL = os.getenv('SG_URL')
SG_SCRIPT = os.getenv('SG_SCRIPT_NAME')
SG_KEY = os.getenv('SG_SCRIPT_KEY')

sg = shotgun_api3.Shotgun(SG_URL, SG_SCRIPT, SG_KEY)

# Check TimeLog entity
print("=== TIMELOG FIELDS ===\n")
try:
    fields = sg.schema_field_read('TimeLog')
    for field_name, field_info in sorted(fields.items()):
        print(f"{field_name}: {field_info['data_type']['value']} - {field_info['name']['value']}")
except:
    print("TimeLog entity not available")

# Sample TimeLogs
print("\n=== SAMPLE TIMELOGS (5) ===\n")
try:
    logs = sg.find('TimeLog', [], 
        ['user', 'date', 'duration', 'project', 'entity', 'description'],
        limit=5)
    for l in logs:
        print(l)
except Exception as e:
    print(f"Error: {e}")

# Check if there's a custom day log entity
print("\n=== COMPOSITING DAY LOG FIELDS ===\n")
try:
    fields = sg.schema_field_read('CustomEntity03')
    for field_name, field_info in sorted(fields.items()):
        if any(x in field_info['name']['value'].lower() for x in ['user', 'name', 'date', 'hour', 'time', 'status', 'attend']):
            print(f"{field_name}: {field_info['data_type']['value']} - {field_info['name']['value']}")
except Exception as e:
    print(f"Error: {e}")

# Check custom entities that might have attendance
print("\n=== CHECKING CUSTOM ENTITIES ===\n")
for entity_type in ['CustomEntity01', 'CustomEntity02', 'CustomEntity03', 'CustomEntity04', 'CustomEntity05']:
    try:
        fields = sg.schema_field_read(entity_type)
        entity_name = list(fields.values())[0].get('entity_type', {}).get('value', entity_type) if fields else entity_type
        relevant = []
        for fn, fi in fields.items():
            name_lower = fi['name']['value'].lower()
            if any(x in name_lower for x in ['hour', 'time', 'attend', 'login', 'logout', 'check']):
                relevant.append(f"  {fn}: {fi['data_type']['value']} - {fi['name']['value']}")
        if relevant:
            print(f"\n{entity_type}:")
            for r in relevant:
                print(r)
    except:
        pass

# Also check the sg_man_days and sg_total_mandays fields on users
print("\n=== USER TIME SUMMARY FIELDS (sample user) ===\n")
user = sg.find_one('HumanUser',
    [['login', 'is', 'nilesh.kute']],
    ['sg_total_mandays__hrs_', 'sg_total_actuals_days_', 'sg_man_days']
)
print(user)

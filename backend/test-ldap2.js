require('dotenv').config();
const ldap = require('ldapjs');

const client = ldap.createClient({
  url: process.env.LDAP_URL
});

client.bind(process.env.LDAP_BIND_DN, process.env.LDAP_BIND_PASSWORD, (err) => {
  if (err) {
    console.error('Bind failed:', err.message);
    process.exit(1);
  }
  console.log('✅ Service account bind successful\n');

  const searchOptions = {
    scope: 'sub',
    filter: '(uid=nilesh.kute)',
    attributes: ['uid', 'cn', 'sn', 'givenName', 'mail', 'displayName', 'department', 'title', 'sAMAccountName', 'memberOf', 'distinguishedName', 'name', 'userPrincipalName']
  };

  client.search(process.env.LDAP_SEARCH_BASE, searchOptions, (err, res) => {
    if (err) {
      console.error('Search failed:', err.message);
      process.exit(1);
    }

    res.on('searchEntry', (entry) => {
      console.log('✅ User found!\n');
      console.log('DN:', entry.objectName.toString());
      console.log('\n=== ATTRIBUTES ===\n');
      
      // Try raw attributes
      if (entry.attributes) {
        entry.attributes.forEach(attr => {
          console.log(`${attr.type}: ${attr.values.join(', ')}`);
        });
      }
      
      // Also try ppiObject
      console.log('\n=== ppiObject ===');
      console.log(JSON.stringify(entry.ppiObject, null, 2));
      
      // Also try object
      console.log('\n=== object ===');
      try {
        console.log(JSON.stringify(entry.object, null, 2));
      } catch(e) {
        console.log('object not available');
      }
    });

    res.on('end', () => {
      client.unbind();
      console.log('\n✅ Done');
    });

    res.on('error', (err) => {
      console.error('Search error:', err.message);
      client.unbind();
    });
  });
});

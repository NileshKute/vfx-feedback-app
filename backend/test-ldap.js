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
    attributes: []  // Empty = return ALL attributes
  };

  client.search(process.env.LDAP_SEARCH_BASE, searchOptions, (err, res) => {
    if (err) {
      console.error('Search failed:', err.message);
      process.exit(1);
    }

    res.on('searchEntry', (entry) => {
      console.log('✅ User found!\n');
      console.log('DN:', entry.objectName);
      console.log('\n=== ALL ATTRIBUTES ===\n');
      const obj = entry.ppiObject || entry.object || {};
      Object.keys(obj).forEach(key => {
        console.log(`${key}: ${obj[key]}`);
      });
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

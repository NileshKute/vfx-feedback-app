const ldap = require('ldapjs');

// Helper to extract attributes from ldapjs entry
const parseEntry = (entry) => {
  const data = {};
  if (entry.attributes) {
    entry.attributes.forEach(attr => {
      if (attr.values && attr.values.length === 1) {
        data[attr.type] = attr.values[0];
      } else if (attr.values && attr.values.length > 1) {
        data[attr.type] = attr.values;
      }
    });
  }
  return data;
};

// Extract department from DN (e.g., OU=Programming from the DN string)
const extractDeptFromDN = (dn) => {
  if (!dn) return '';
  const dnStr = dn.toString();
  const match = dnStr.match(/OU=([^,]+)/);
  if (match && match[1] !== 'Redchillies') {
    return match[1];
  }
  // Try second OU if first is the user's name-related
  const matches = dnStr.match(/OU=([^,]+)/g);
  if (matches) {
    for (const m of matches) {
      const val = m.replace('OU=', '');
      if (val !== 'Redchillies') return val;
    }
  }
  return '';
};

const authenticateUser = (username, password) => {
  return new Promise((resolve, reject) => {

    const client = ldap.createClient({
      url: process.env.LDAP_URL,
      reconnect: false,
      connectTimeout: 10000
    });

    client.on('error', (err) => {
      reject(new Error('LDAP connection failed: ' + err.message));
    });

    // Step 1: Bind with service account
    client.bind(process.env.LDAP_BIND_DN, process.env.LDAP_BIND_PASSWORD, (err) => {
      if (err) {
        client.unbind();
        return reject(new Error('LDAP service bind failed'));
      }

      // Step 2: Search for user
      const searchOptions = {
        scope: 'sub',
        filter: `(uid=${username})`,
        attributes: ['uid', 'cn', 'sn', 'givenName', 'mail', 'displayName', 'department', 'title', 'sAMAccountName', 'memberOf', 'distinguishedName', 'name', 'userPrincipalName']
      };

      client.search(process.env.LDAP_SEARCH_BASE, searchOptions, (err, res) => {
        if (err) {
          client.unbind();
          return reject(new Error('LDAP search failed'));
        }

        let userData = null;
        let userDN = null;

        res.on('searchEntry', (entry) => {
          const obj = parseEntry(entry);
          userDN = entry.objectName ? entry.objectName.toString() : obj.distinguishedName;

          const department = obj.department || extractDeptFromDN(userDN);

          userData = {
            username: obj.uid || obj.sAMAccountName || username,
            email: obj.mail || obj.userPrincipalName || '',
            displayName: obj.displayName || obj.cn || obj.name || username,
            firstName: obj.givenName || '',
            lastName: obj.sn || '',
            department: department,
            title: obj.title || '',
            memberOf: Array.isArray(obj.memberOf) ? obj.memberOf : (obj.memberOf ? [obj.memberOf] : [])
          };
        });

        res.on('error', (err) => {
          client.unbind();
          reject(new Error('LDAP search error'));
        });

        res.on('end', () => {
          if (!userData || !userDN) {
            client.unbind();
            return reject(new Error('User not found in LDAP'));
          }

          // Step 3: Authenticate with user's password
          const userClient = ldap.createClient({
            url: process.env.LDAP_URL,
            reconnect: false,
            connectTimeout: 10000
          });

          userClient.on('error', () => {
            client.unbind();
            reject(new Error('Invalid credentials'));
          });

          userClient.bind(userDN, password, (err) => {
            userClient.unbind();
            client.unbind();

            if (err) {
              return reject(new Error('Invalid credentials'));
            }

            resolve(userData);
          });
        });
      });
    });
  });
};

module.exports = { authenticateUser };
const { withGradleProperties } = require('expo/config-plugins');

// Android caps AsyncStorage at 6 MB, which a few hundred items with photos would fill.
module.exports = (config) => withGradleProperties(config, (c) => {
  c.modResults = c.modResults.filter((p) => p.key !== 'AsyncStorage_db_size_in_MB');
  c.modResults.push({ type: 'property', key: 'AsyncStorage_db_size_in_MB', value: '50' });
  return c;
});

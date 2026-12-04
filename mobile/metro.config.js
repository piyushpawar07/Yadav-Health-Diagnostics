// Metro bundler settings. The app lives inside the website's repository, whose own node_modules
// (one folder up) holds different versions of shared packages, such as React 19.0 instead of 19.3.
// Node's lookup would quietly use those if a package were missing here, which works on this computer
// but crashes ("Invalid hook call") or breaks cloud builds. Blocking that folder makes the mistake visible.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Windows paths may spell the drive letter either way (E: or e:). Metro merges all block patterns into
// one, so they must share the same flags; the drive letter is matched in both cases instead of using /i.
const segment = part =>
  /^[A-Za-z]:$/.test(part) ? `[${part[0].toUpperCase()}${part[0].toLowerCase()}]:` : escapeRegExp(part);
const websitePackages = path.resolve(__dirname, '..', 'node_modules');
const pattern = websitePackages.split(/[\\/]/).map(segment).join('[\\\\/]');

config.resolver.blockList = [].concat(config.resolver.blockList ?? [], new RegExp(`^${pattern}[\\\\/]`));

module.exports = config;

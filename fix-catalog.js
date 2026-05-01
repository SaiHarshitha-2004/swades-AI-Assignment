import fs from 'fs';
import path from 'path';

function findPackageJsons(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    if (file === 'node_modules' || file === '.git') continue;
    const filePath = path.join(dir, file);
    if (fs.statSync(filePath).isDirectory()) {
      findPackageJsons(filePath, fileList);
    } else if (file === 'package.json') {
      fileList.push(filePath);
    }
  }
  return fileList;
}

const rootDir = process.cwd();
const rootPkgPath = path.join(rootDir, 'package.json');
const rootPkg = JSON.parse(fs.readFileSync(rootPkgPath, 'utf8'));
const catalog = rootPkg.workspaces?.catalog || {};

const allPkgs = findPackageJsons(rootDir);

for (const pkgPath of allPkgs) {
  let content = fs.readFileSync(pkgPath, 'utf8');
  let pkg = JSON.parse(content);
  let changed = false;

  ['dependencies', 'devDependencies', 'peerDependencies'].forEach(depType => {
    if (pkg[depType]) {
      for (const [dep, ver] of Object.entries(pkg[depType])) {
        if (ver === 'catalog:') {
          pkg[depType][dep] = catalog[dep] || '*';
          changed = true;
        }
      }
    }
  });

  if (changed) {
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
    console.log(`Updated ${pkgPath}`);
  }
}

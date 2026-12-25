// node scripts/ci-files.mjs dist out：核对安装包和 latest.yml 对得上，再挑到 out。只给一个文件夹就只核对
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const [from, to] = process.argv.slice(2), v = JSON.parse(fs.readFileSync('package.json', 'utf8')).version, exe = `Yigao-${v}-Windows.exe`, die = m => { console.error(m); process.exit(1); };
const yml = fs.readFileSync(path.join(from, 'latest.yml'), 'utf8'), bin = fs.readFileSync(path.join(from, exe)), get = k => new RegExp(`^${k}: (.+)$`, 'm').exec(yml)?.[1].trim();
if (get('version') !== v) die(`latest.yml 的版本是 ${get('version')}，不是 ${v}`);
if (get('path') !== exe) die(`latest.yml 里的文件名是 ${get('path')}`);
if (get('sha512') !== crypto.createHash('sha512').update(bin).digest('base64')) die('校验码对不上');
if (to) { fs.mkdirSync(to, { recursive: true }); for (const f of [exe, 'latest.yml']) fs.copyFileSync(path.join(from, f), path.join(to, f)); }
console.log(`${exe} ${bin.length} 字节，sha256 ${crypto.createHash('sha256').update(bin).digest('hex')}`);

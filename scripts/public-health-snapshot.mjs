import { writeFile } from 'node:fs/promises';
import { publicSiteHealth } from '../admin-auth/live-monitor.mjs';

const checkedAt=new Date().toISOString();
const sites=await publicSiteHealth(fetch,checkedAt);
const health=sites.map(({url,status,canonicalVerified})=>({url,status,canonicalVerified}));
await writeFile(new URL('../dist/portfolio-health.json',import.meta.url),JSON.stringify({checkedAt,health})+'\n');

import {build} from 'esbuild';
import {spawnSync} from 'node:child_process';
await build({entryPoints:['tests/game.test.ts'],bundle:true,platform:'node',format:'esm',outfile:'outputs/game.test.mjs'});
const result=spawnSync(process.execPath,['--test','outputs/game.test.mjs'],{stdio:'inherit'});process.exitCode=result.status;

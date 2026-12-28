#!/usr/bin/env node
// 用户流程剧本（样板 AskBible D-542）：像真人一样点按钮，检查「点一串之后状态不对」的 bug。
// 公用库 ~/bin/flow-test-lib.mjs；本项目只写 flows/*.mjs。说明 docs/verification/flow-tests.md。
// 用法：node scripts/flow-tests/run.mjs --base http://127.0.0.1:5197 [--only deeplink-twice,tab-switch] [--json]
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const lib = await import(pathToFileURL(join(homedir(), 'bin/flow-test-lib.mjs')).href);
await lib.runFlowTests({ flowsDir: join(HERE, 'flows') });

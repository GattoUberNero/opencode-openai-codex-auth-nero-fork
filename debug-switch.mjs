import { initializePoolManager, getPoolManager } from './dist/lib/account-pool.js';
import { readFile } from 'fs/promises';

async function debugSwitch() {
	try {
		console.log('=== DEBUG: Account Switching ===\n');

		await initializePoolManager();
		const manager = getPoolManager();

		// Show current state
		const authPath = process.env.HOME + '/.local/share/opencode/auth.json';
		let authData = JSON.parse(await readFile(authPath, 'utf-8'));

		console.log('📍 BEFORE SWITCH:');
		console.log('  Account ID:', authData.openai?.accountId);
		console.log('  Access token (first 50 chars):', authData.openai?.access?.substring(0, 50));

		// Switch to account 01
		console.log('\n🔄 Switching to account 01...');
		const result = await manager.switchAccount('01', 'manual', 'Debug test');
		console.log('  Switch result:', result);

		// Read again
		authData = JSON.parse(await readFile(authPath, 'utf-8'));

		console.log('\n📍 AFTER SWITCH:');
		console.log('  Account ID:', authData.openai?.accountId);
		console.log('  Access token (first 50 chars):', authData.openai?.access?.substring(0, 50));

		// Switch to account 02
		console.log('\n🔄 Switching to account 02...');
		const result2 = await manager.switchAccount('02', 'manual', 'Debug test 2');
		console.log('  Switch result:', result2);

		// Read again
		authData = JSON.parse(await readFile(authPath, 'utf-8'));

		console.log('\n📍 AFTER SECOND SWITCH:');
		console.log('  Account ID:', authData.openai?.accountId);
		console.log('  Access token (first 50 chars):', authData.openai?.access?.substring(0, 50));

		// Show what's in the pool
		console.log('\n📦 Pool accounts:');
		const poolPath = process.env.HOME + '/.local/share/opencode/auth-pool';

		for (const id of ['01', '02']) {
			const poolFile = `${poolPath}/${id}/auth.json`;
			try {
				const poolData = JSON.parse(await readFile(poolFile, 'utf-8'));
				console.log(`\n  ${id}:`);
				console.log('    Format:', poolData.openai ? 'OpenCode' : (poolData.tokens ? 'Codex CLI' : 'Unknown'));
				if (poolData.openai) {
					console.log('    Account ID:', poolData.openai.accountId);
				} else if (poolData.tokens) {
					console.log('    Account ID:', poolData.tokens.account_id);
				}
			} catch (err) {
				console.log(`  ${id}: Error reading - ${err.message}`);
			}
		}

	} catch (error) {
		console.error('\n❌ Error:', error.message);
		console.error(error.stack);
	}
}

debugSwitch();

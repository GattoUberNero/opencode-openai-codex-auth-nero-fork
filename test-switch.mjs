import { initializePoolManager, getPoolManager } from './dist/lib/account-pool.js';
import { readFile } from 'fs/promises';

async function testSwitch() {
	try {
		// Initialize first!
		console.log('Initializing...');
		await initializePoolManager();

		const manager = getPoolManager();

		// Check current active
		console.log('\n📍 Current active account:');
		const current = await manager.getActiveAccount();
		if (current) {
			console.log(`  - ID: ${current.id}`);
			console.log(`  - Account ID: ${current.accountId}`);
			console.log(`  - Email: ${current.email}`);
		} else {
			console.log('  - No active account');
		}

		// Switch to account 02
		console.log('\n🔄 Switching to account 02...');
		const switched = await manager.switchAccount('02', 'manual', 'Test switch');

		if (switched) {
			console.log('✅ Switch successful!');

			// Verify active auth.json
			const authPath = process.env.HOME + '/.local/share/opencode/auth.json';
			const authData = JSON.parse(await readFile(authPath, 'utf-8'));

			console.log('\n📄 Active auth.json content:');
			console.log('  - Has openai:', !!authData.openai);
			console.log('  - Type:', authData.openai?.type);
			console.log('  - Account ID:', authData.openai?.accountId);
			console.log('  - Has google:', !!authData.google);

			// Check rotation history
			const history = manager.getRotationHistory();
			console.log('\n📜 Rotation History:');
			history.slice(-3).forEach((event, i) => {
				console.log(`  ${i + 1}. ${event.fromAccount} → ${event.toAccount} (${event.reason})`);
			});

		} else {
			console.log('❌ Switch failed - check logs above');
		}

	} catch (error) {
		console.error('❌ Error:', error.message);
		console.error(error.stack);
	}
}

testSwitch();

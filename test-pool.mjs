import { initializePoolManager, getPoolManager } from './dist/lib/account-pool.js';

async function test() {
	try {
		console.log('Initializing AccountPoolManager...');
		await initializePoolManager();

		const manager = getPoolManager();
		const config = manager.getConfig();

		console.log('\n📊 Configuration:');
		console.log('- Auth Pool Path:', config.authPoolPath);
		console.log('- Auto Rotate:', config.autoRotate);
		console.log('- Strategy:', config.rotationStrategy);
		console.log('- Accounts found:', config.accounts?.length || 0);

		if (config.accounts && config.accounts.length > 0) {
			console.log('\n📋 Discovered Accounts:');
			config.accounts.forEach((acc, i) => {
				console.log(`  ${i + 1}. ID: ${acc.id}, Enabled: ${acc.enabled}`);
			});
		}

		// Get all accounts with details
		const accounts = await manager.getAllAccounts();
		console.log('\n🔍 Account Details:');
		for (const acc of accounts) {
			console.log(`\n  Account: ${acc.id}`);
			console.log(`  - Has tokens: ${!!acc.tokens}`);
			console.log(`  - Account ID: ${acc.accountId || 'N/A'}`);
			console.log(`  - Email: ${acc.email || 'N/A'}`);
			console.log(`  - Token Status: ${acc.tokenStatus || 'N/A'}`);
		}

		console.log('\n✅ AccountPoolManager works!');
	} catch (error) {
		console.error('❌ Error:', error.message);
		console.error(error.stack);
	}
}

test();

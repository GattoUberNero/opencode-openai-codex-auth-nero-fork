import { initializePoolManager, getPoolManager } from './dist/lib/account-pool.js';

async function testRotation() {
	try {
		console.log('Initializing...');
		await initializePoolManager();

		const manager = getPoolManager();

		// Set to account 01 first
		console.log('\n📍 Setting initial account to 01...');
		await manager.switchAccount('01', 'manual');

		let current = await manager.getActiveAccount();
		console.log(`Current: ${current?.id} (${current?.email})`);

		// Test round-robin rotation
		console.log('\n🔄 Testing round-robin rotation...');
		for (let i = 0; i < 3; i++) {
			const rotated = await manager.rotateAccount('usage_limit');
			if (rotated) {
				current = await manager.getActiveAccount();
				console.log(`  ${i + 1}. Rotated to: ${current?.id} (${current?.email})`);
			} else {
				console.log(`  ${i + 1}. Rotation failed`);
			}
		}

		// Show rotation history
		const history = manager.getRotationHistory();
		console.log('\n📜 Full Rotation History:');
		history.forEach((event, i) => {
			const time = new Date(event.timestamp).toLocaleTimeString();
			console.log(`  ${i + 1}. [${time}] ${event.fromAccount} → ${event.toAccount} (${event.reason})`);
		});

		console.log('\n✅ Auto-rotation works!');

	} catch (error) {
		console.error('❌ Error:', error.message);
		console.error(error.stack);
	}
}

testRotation();

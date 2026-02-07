const { Keypair } = require('@solana/web3.js');
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, '../data/db.json');
if (!fs.existsSync(dbPath)) fs.writeFileSync(dbPath, JSON.stringify({}));

function saveUserWallet(userId, pubKey, privKey) {
    const db = JSON.parse(fs.readFileSync(dbPath));
    db[userId] = { pubKey, privKey };
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
}

module.exports = async function(ctx) {
    const userId = ctx.from.id;
    const { Keypair } = require('@solana/web3.js');
    const kp = Keypair.generate();
    const pubKey = kp.publicKey.toBase58();
    const privKey = Array.from(kp.secretKey);

    saveUserWallet(userId, pubKey, privKey);

    await ctx.reply(`🧾 Your Solana devnet wallet is ready!

💼 Address: \`${pubKey}\`

💸 Fund this wallet using the [Solana Devnet Faucet](https://solfaucet.com)
Then come back and play!`);
};

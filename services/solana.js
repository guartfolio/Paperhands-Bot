const {
    Connection,
    PublicKey,
    Keypair,
    LAMPORTS_PER_SOL,
    Transaction,
    SystemProgram,
    sendAndConfirmTransaction
} = require('@solana/web3.js');
const bs58 = require('bs58');

const connection = new Connection('https://api.devnet.solana.com', 'confirmed');

const ESCROW_PUBLIC_KEY = process.env.ESCROW_PUBLIC_KEY;
const ESCROW_PRIVATE_KEY = process.env.ESCROW_PRIVATE_KEY;
const FEE_RECEIVER = process.env.FEE_RECEIVER;

const escrowKeypair = Keypair.fromSecretKey(bs58.decode(ESCROW_PRIVATE_KEY));

async function getBalance(pubkeyStr) {
    const pubkey = new PublicKey(pubkeyStr);
    const balance = await connection.getBalance(pubkey);
    return balance / LAMPORTS_PER_SOL;
}

async function sendSol(destination, amount) {
    const toPubkey = new PublicKey(destination);
    const transaction = new Transaction().add(
        SystemProgram.transfer({
            fromPubkey: escrowKeypair.publicKey,
            toPubkey,
            lamports: amount * LAMPORTS_PER_SOL
        })
    );
    await sendAndConfirmTransaction(connection, transaction, [escrowKeypair]);
}

async function payoutGame(winnerPubkey, amount) {
    const total = amount * 2;
    const fee = 0.001;
    const payout = total - fee;

    await sendSol(winnerPubkey, payout);
    await sendSol(FEE_RECEIVER, fee);
}

async function refundPlayer(playerPubkey, amount) {
    await sendSol(playerPubkey, amount);
}

module.exports = {
    getBalance,
    sendSol,
    payoutGame,
    refundPlayer
};

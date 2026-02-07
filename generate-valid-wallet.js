const { Keypair } = require('@solana/web3.js');
const bs58 = require('bs58');

const keypair = Keypair.generate();

console.log("ESCROW_PUBLIC_KEY=" + keypair.publicKey.toBase58());
console.log("ESCROW_PRIVATE_KEY=" + bs58.encode(keypair.secretKey));

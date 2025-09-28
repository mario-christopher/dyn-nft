# Dyn-NFT 🎨

A modern NFT minting dApp built with React and Dynamic Labs wallet integration.

## Features

- **Multi-Wallet Support** - Connect via Dynamic Labs (Ethereum & Solana wallets)
- **NFT Minting** - Upload images to IPFS, add custom traits, mint for 0.001 ETH
- **Collection Gallery** - View your minted NFTs with progressive loading
- **Multi-Network** - Supports Sepolia, Mainnet, Base, and other supported EVMs
- **Modern UI** - Dark/light theme with responsive design

## Tech Stack

**Frontend**
- React 19 + TypeScript + Vite
- Dynamic Labs SDK for wallet connectivity
- Wagmi + ethers.js for blockchain interaction
- IPFS for decentralized storage

**Smart Contract**
- Solidity ERC721 (OpenZeppelin)
- Hardhat for development & deployment
- Max supply: 1000 NFTs

## Local Setup

### Prerequisites
- Node.js 22+
- Deployed NFT Smart Contract

### Installation

```bash
# Clone repository
git clone <repo-url>
cd dyn-nft

# Install dependencies
yarn install

# Copy .env.example and create .env. Update .env with relevant values

# ensure correct version of node is installed
nvm use

# Start development server
yarn dev
```

## Usage

1. Signup or Login using Dynamic Labs widget (This automatically creates an embedded wallet for you.)
2. Switch to a supported network in the Dynamic Labs widget (Sepolia recommended for testing)
3. Fund you wallet with ETH
4. Create your NFT by uploading an image and adding metadata and traits
5. Mint your NFT for 0.001 ETH
6. View your collection in the gallery

---
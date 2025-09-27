import { ethers } from 'ethers';
import type { NFTMetadata } from './ipfs';

export interface NFT {
  tokenId: string;
  name: string;
  description: string;
  image: string;
  owner: string;
  tokenURI: string;
  attributes?: Array<{
    trait_type: string;
    value: string | number;
  }>;
  isLoading?: boolean;
  loadingError?: string;
  retryCount?: number;
}

export interface MintingStatus {
  status: 'idle' | 'uploading' | 'minting' | 'success' | 'error';
  message?: string;
  txHash?: string;
}

// Contract ABI - Essential functions only
export const NFT_CONTRACT_ABI = [
  "function mint(string memory tokenURI) public payable",
  "function tokenURI(uint256 tokenId) public view returns (string memory)",
  "function ownerOf(uint256 tokenId) public view returns (address)",
  "function balanceOf(address owner) public view returns (uint256)",
  "function totalSupply() public view returns (uint256)",
  "function tokensOfOwner(address owner) public view returns (uint256[])",
  "function MINT_PRICE() public view returns (uint256)",
  "function MAX_SUPPLY() public view returns (uint256)",
  "event NFTMinted(address indexed minter, uint256 indexed tokenId, string tokenURI)"
];

export const MAX_SUPPLY = 1000;
export const MINT_PRICE_STR = "0.001";
export const MINT_PRICE = ethers.parseEther(MINT_PRICE_STR);

export const mintNFT = async (
  tokenURI: string,
  signer: ethers.Signer,
  contractAddress?: string
): Promise<{ txHash: string; tokenId?: number }> => {
  try {
    const address = contractAddress || import.meta.env.VITE_CONTRACT_ADDRESS;
    if (!address) {
      throw new Error('Contract address not configured');
    }

    const contract = new ethers.Contract(address, NFT_CONTRACT_ABI, signer);

    // Estimate gas
    const gasEstimate = await contract.mint.estimateGas(tokenURI, {
      value: MINT_PRICE
    });

    // Add 20% buffer to gas estimate
    const gasLimit = (gasEstimate * BigInt(120)) / BigInt(100);

    const tx = await contract.mint(tokenURI, {
      value: MINT_PRICE,
      gasLimit
    });

    console.log('Transaction sent:', tx.hash);

    // Wait for transaction confirmation
    const receipt = await tx.wait();
    console.log('Transaction confirmed:', receipt);

    // Extract token ID from events
    const mintEvent = receipt.logs?.find((log: any) => {
      try {
        const parsed = contract.interface.parseLog(log);
        return parsed?.name === 'NFTMinted';
      } catch {
        return false;
      }
    });

    let tokenId;
    if (mintEvent) {
      try {
        const parsed = contract.interface.parseLog(mintEvent);
        tokenId = Number(parsed?.args?.tokenId);
      } catch {
        // Token ID parsing failed, but mint was successful
      }
    }

    return {
      txHash: tx.hash,
      tokenId
    };
  } catch (error: any) {
    console.error('Error minting NFT:', error);

    if (error.code === 'INSUFFICIENT_FUNDS') {
      throw new Error('Insufficient funds for minting');
    } else if (error.code === 'ACTION_REJECTED') {
      throw new Error('Transaction rejected by user');
    } else if (error.message?.includes('Max supply reached')) {
      throw new Error('Maximum supply reached');
    } else if (error.message?.includes('Max per wallet reached')) {
      throw new Error('Maximum NFTs per wallet reached');
    } else {
      throw new Error(error.reason || error.message || 'Failed to mint NFT');
    }
  }
};

export const getUserTokenIds = async (
  userAddress: string,
  provider: ethers.Provider,
  contractAddress?: string
): Promise<string[]> => {
  try {
    const address = contractAddress || import.meta.env.VITE_CONTRACT_ADDRESS;
    if (!address) {
      return [];
    }

    const contract = new ethers.Contract(address, NFT_CONTRACT_ABI, provider);
    const tokenIds = await contract.tokensOfOwner(userAddress);

    return tokenIds.map((id: any) => id.toString());
  } catch (error) {
    console.error('Error fetching user token IDs:', error);
    return [];
  }
};

export const createNFTPlaceholders = async (
  tokenIds: string[],
  userAddress: string,
  provider: ethers.Provider,
  contractAddress?: string
): Promise<NFT[]> => {
  try {
    const address = contractAddress || import.meta.env.VITE_CONTRACT_ADDRESS;
    if (!address) {
      return [];
    }

    const contract = new ethers.Contract(address, NFT_CONTRACT_ABI, provider);
    const nfts: NFT[] = [];

    for (const tokenId of tokenIds) {
      try {
        const tokenURI = await contract.tokenURI(tokenId);

        nfts.push({
          tokenId,
          name: `NFT #${tokenId}`,
          description: 'Loading metadata...',
          image: '', // Will be populated later
          owner: userAddress,
          tokenURI,
          isLoading: true,
          retryCount: 0
        });
      } catch (error) {
        console.error(`Error fetching tokenURI for token ${tokenId}:`, error);
        // Create placeholder even if tokenURI fails
        nfts.push({
          tokenId,
          name: `NFT #${tokenId}`,
          description: 'Error loading token data',
          image: '',
          owner: userAddress,
          tokenURI: '',
          isLoading: false,
          loadingError: 'Failed to fetch token URI'
        });
      }
    }

    return nfts;
  } catch (error) {
    console.error('Error creating NFT placeholders:', error);
    return [];
  }
};

export const fetchNFTMetadataWithRetry = async (
  tokenURI: string,
  maxRetries: number = 3,
  retryDelay: number = 5000
): Promise<NFTMetadata> => {
  let lastError: Error;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(tokenURI);

      if (response.status === 504) {
        throw new Error(`Gateway timeout (504) - attempt ${attempt + 1}/${maxRetries + 1}`);
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      lastError = error as Error;
      console.warn(`Attempt ${attempt + 1}/${maxRetries + 1} failed for ${tokenURI}:`, error);

      // If this isn't the last attempt and it's a 504 error, wait before retrying
      if (attempt < maxRetries && (error as Error).message.includes('504')) {
        console.log(`Waiting ${retryDelay}ms before retry...`);
        await new Promise(resolve => setTimeout(resolve, retryDelay));
      } else if (attempt < maxRetries) {
        // For non-504 errors, wait a shorter time
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  }

  throw lastError!;
};

export const isContractDeployed = async (
  provider: ethers.Provider,
  contractAddress: string
) => {
  const code = await provider.getCode(contractAddress);
  return (code !== "0x");
}

export const getContractInfo = async (
  provider: ethers.Provider,
  contractAddress?: string
): Promise<{ totalSupply: number; maxSupply: number; mintPrice: string }> => {
  const address = contractAddress || import.meta.env.VITE_CONTRACT_ADDRESS;
  // Return default values if contract not configured (development mode)
  if (!address) {
    console.warn('Contract address not configured - using default values');
    return {
      totalSupply: 0,
      maxSupply: MAX_SUPPLY,
      mintPrice: MINT_PRICE_STR
    };
  }

  try {
    const contract = new ethers.Contract(address, NFT_CONTRACT_ABI, provider);
    const [totalSupply, maxSupply, mintPrice] = await Promise.all([
      contract.totalSupply(),
      contract.MAX_SUPPLY(),
      contract.MINT_PRICE()
    ]);

    return {
      totalSupply: Number(totalSupply),
      maxSupply: Number(maxSupply),
      mintPrice: ethers.formatEther(mintPrice)
    };
  } catch (error) {
    console.error('Error fetching contract info:', error);
    return {
      totalSupply: 0,
      maxSupply: MAX_SUPPLY,
      mintPrice: MINT_PRICE_STR
    };
  }
};

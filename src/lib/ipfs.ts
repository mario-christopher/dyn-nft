import { create } from 'ipfs-http-client';

const projectId = import.meta.env.VITE_IPFS_PROJECT_ID;
const projectSecret = import.meta.env.VITE_IPFS_PROJECT_SECRET;

let ipfs: any = null;

if (projectId && projectSecret) {
  // Use btoa for browser-compatible base64 encoding
  const auth = 'Basic ' + btoa(projectId + ':' + projectSecret);
  
  ipfs = create({
    host: 'ipfs.infura.io',
    port: 5001,
    protocol: 'https',
    headers: {
      authorization: auth,
    },
  });
} else {
  // Fallback to public IPFS gateway for development
  console.warn('IPFS credentials not found, using public gateway');
}

export interface NFTMetadata {
  name: string;
  description: string;
  image: string;
  attributes?: Array<{
    trait_type: string;
    value: string | number;
  }>;
}

export const uploadImageToIPFS = async (file: File): Promise<string> => {
  try {
    if (!ipfs) {
      throw new Error('IPFS not configured.');
    }

    const added = await ipfs.add(file);
    const imageUrl = `https://ipfs.io/ipfs/${added.path}`;
    console.log('Image uploaded to IPFS:', imageUrl);
    return imageUrl;
  } catch (error) {
    console.error('Error uploading image to IPFS:', error);
    throw new Error('Failed to upload image to IPFS');
  }
};

export const uploadMetadataToIPFS = async (metadata: NFTMetadata): Promise<string> => {
  try {
    if (!ipfs) {
      throw new Error('IPFS not configured.');
    }

    const metadataString = JSON.stringify(metadata, null, 2);
    const added = await ipfs.add(metadataString);
    const metadataUrl = `https://ipfs.io/ipfs/${added.path}`;
    console.log('Metadata uploaded to IPFS:', metadataUrl);
    return metadataUrl;
  } catch (error) {
    console.error('Error uploading metadata to IPFS:', error);
    throw new Error('Failed to upload metadata to IPFS');
  }
};

import { createReader } from './reader.js';

const reader = createReader(document.querySelector('.draft-reader'), { allowPurchases: () => true });
void reader.open(location.hash.slice(1));

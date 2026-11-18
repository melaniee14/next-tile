import starterKitImage from '../assets/product-starter-kit.png'
import ledTileImage from '../assets/product-led-tile.png'
import controllerTileImage from '../assets/product-controller-tile.png'
import starterKitDetailImage from '../assets/product-starter-kit-detail.png'

export type Product = {
  slug: string
  name: string
  summary: string
  image: string
  // Detail page fields
  price?: string
  tag?: string
  description?: string
  detailImage?: string
}

export const currentProducts: Product[] = [
  {
    slug: 'starter-kit',
    name: 'Starter Kit',
    summary:
      'Start exploring electronics with a collection of magnetic tiles designed for hands-on circuit building and coding.',
    image: starterKitImage,
    detailImage: starterKitDetailImage,
    price: '$150',
    tag: '8 tiles',
    description:
      'Start exploring electronics with eight magnetic tiles and connection accessories. Snap LED and controller tiles together to build circuits, then use simple coding blocks to experiment with colors and blinking patterns.',
  },
  {
    slug: 'led-tile',
    name: 'LED Tile',
    summary:
      'Bring circuits to life with light. Experiment with connections and see your ideas glow.',
    image: ledTileImage,
  },
  {
    slug: 'controller-tile',
    name: 'Controller Tile',
    summary:
      'Take the next step into coding. Program how your connected tiles behave and bring new ideas to life.',
    image: controllerTileImage,
  },
]

// Matches the Coming Soon frame in Figma for now; swap in upcoming products when ready
export const comingSoonProducts: Product[] = currentProducts

export function findProduct(slug: string | undefined) {
  return currentProducts.find((product) => product.slug === slug)
}

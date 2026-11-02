import { useState } from 'react'
import './products.css'

const placeholderText = 'lorem ipsum dolor sit amet consectetur adipiscing elit aut culpa et'

type Product = {
  name: string
  summary: string
  image?: string
}

const currentProducts: Product[] = [
  { name: 'Starter Kit', summary: placeholderText },
  { name: 'LED Tile', summary: placeholderText },
  { name: 'Controller Tile', summary: placeholderText },
]

const comingSoonProducts: Product[] = [
  { name: 'Tile', summary: placeholderText },
  { name: 'Tile', summary: placeholderText },
  { name: 'Tile', summary: placeholderText },
]

function ProductCard({ product }: { product: Product }) {
  return (
    <div className="product-card">
      <div className="product-card-image">
        {product.image && <img src={product.image} alt={product.name} />}
      </div>
      <div className="product-card-body">
        <h2>{product.name}</h2>
        <p>{product.summary}</p>
        <span className="product-card-oval" />
      </div>
    </div>
  )
}

export default function Products() {
  const [tab, setTab] = useState<'current' | 'coming-soon'>('current')
  const products = tab === 'current' ? currentProducts : comingSoonProducts

  return (
    <section className="products">
      <div className="products-tabs">
        <button
          type="button"
          className={tab === 'current' ? 'products-tab active' : 'products-tab'}
          onClick={() => setTab('current')}
        >
          Current Products
        </button>
        <button
          type="button"
          className={tab === 'coming-soon' ? 'products-tab active' : 'products-tab'}
          onClick={() => setTab('coming-soon')}
        >
          Coming Soon
        </button>
      </div>

      <div className="products-grid">
        {products.map((product, i) => (
          <ProductCard key={`${tab}-${i}`} product={product} />
        ))}
      </div>
    </section>
  )
}

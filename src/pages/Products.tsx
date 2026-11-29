import { useState } from 'react'
import { Link } from 'react-router-dom'
import './products.css'
import { comingSoonProducts, currentProducts } from './productData'
import type { Product } from './productData'

function ProductCard({ product }: { product: Product }) {
  return (
    <article className="product-card">
      <div className="product-card-image">
        <img src={product.image} alt={product.name} />
      </div>
      <div className="product-card-body">
        <h2>{product.name}</h2>
        <p>{product.summary}</p>
        <Link to={`/products/${product.slug}`} className="product-card-link">
          Learn More
        </Link>
      </div>
    </article>
  )
}

export default function Products() {
  const [tab, setTab] = useState<'current' | 'coming-soon'>('current')
  const products = tab === 'current' ? currentProducts : comingSoonProducts

  return (
    <section className="products">
      <div className="products-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'current'}
          className={tab === 'current' ? 'products-tab active' : 'products-tab'}
          onClick={() => setTab('current')}
        >
          Current Products
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'coming-soon'}
          className={tab === 'coming-soon' ? 'products-tab active' : 'products-tab'}
          onClick={() => setTab('coming-soon')}
        >
          Coming Soon
        </button>
      </div>

      <div className="products-grid">
        {products.map((product) => (
          <ProductCard key={`${tab}-${product.slug}`} product={product} />
        ))}
      </div>
    </section>
  )
}

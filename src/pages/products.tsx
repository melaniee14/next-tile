import { useState } from 'react'
import './products.css'

const placeholderText = 'lorem ipsum dolor sit amet consectetur adipiscing elit aut culpa et'

const products = [
  { name: 'Starter Kit', summary: placeholderText },
  { name: 'LED Tile', summary: placeholderText },
  { name: 'Controller Tile', summary: placeholderText },
]

export default function Products() {
  const [tab, setTab] = useState<'current' | 'coming-soon'>('current')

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

      {tab === 'current' && (
        <div className="products-grid">
          {products.map((product) => (
            <div key={product.name} className="product-card">
              <h2>{product.name}</h2>
              <p>{product.summary}</p>
              <span className="product-card-oval" />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
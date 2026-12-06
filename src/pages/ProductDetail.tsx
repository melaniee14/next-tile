import { Link, Navigate, useParams } from 'react-router-dom'
import './products.css'
import { findProduct } from './productData'

export default function ProductDetail() {
  const { slug } = useParams()
  const product = findProduct(slug)

  if (!product) {
    return <Navigate to="/products" replace />
  }

  return (
    <div className="product-detail-viewport">
      <section className="product-detail">
        <nav className="product-breadcrumb" aria-label="Breadcrumb">
          <Link to="/products">Products</Link>
          <svg viewBox="0 0 10 12" aria-hidden="true">
            <path d="M1 0l8 6-8 6z" fill="currentColor" />
          </svg>
          <span aria-current="page">{product.name}</span>
        </nav>

        <div className="product-detail-main">
          <div className={`product-detail-image${product.imageFit === 'contain' ? ' is-contain' : ''}`}>
            <img src={product.image} alt={product.name} />
          </div>

          <div className="product-detail-info">
            <h1>{product.name}</h1>
            {product.price && <p className="product-detail-price">{product.price}</p>}
            <Link to="/pilot#contact" className="product-detail-button">
              Request Pilot
            </Link>
            {product.tag && <span className="product-detail-tag">{product.tag}</span>}
            {product.description && (
              <p className="product-detail-description">{product.description}</p>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

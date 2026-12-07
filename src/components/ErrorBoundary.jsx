// گرفتن خطای رندر یک بخش، تا کل برنامه سفید نشود و پیام خوانا نشان داده شود.
// استفاده: <ErrorBoundary title="...">...</ErrorBoundary>
import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    // جزئیات کامل برای کنسول؛ روی صفحه فقط پیام کوتاه می‌آید
    console.error('render error', error, info)
  }

  render() {
    const error = this.state.error
    if (!error) return this.props.children
    return (
      <div className="card">
        <h3>{this.props.title || 'این بخش نمایش داده نشد'}</h3>
        <p className="error">{String((error && error.message) || error)}</p>
        <p className="hint">
          این پیام از خطای نمایش داده‌ها می‌آید و اطلاعات ذخیره‌شده‌ی شما را تغییر نمی‌دهد. اگر تکرار شد، کد این پیام را
          برای پشتیبانی بفرستید.
        </p>
        <div className="actions">
          <button type="button" className="primary" onClick={() => this.setState({ error: null })}>
            بستن پیام
          </button>
        </div>
      </div>
    )
  }
}

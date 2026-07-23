import React, { Component } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import API_URL from '../../config'
import Blocks from './Blocks'
import ConductTransaction from './ConductTransaction'
import TransactionPool from './TransactionPool'
class App extends Component {
  state = { walletInfo: { address: 'fooxv6', balance: 9999 } }

  componentDidMount() {
    fetch(`${API_URL}/api/wallet-info`)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Request failed: ${response.status}`)
        }
        return response.json()
      })
      .then((json) => this.setState({ walletInfo: json }))
      .catch((error) => console.error('Failed to fetch wallet info:', error))
  }

  render() {
    const { address, balance } = this.state.walletInfo

    return (
      <div className='min-vh-100 bg-light'>
        <nav className='navbar navbar-dark bg-dark shadow-sm'>
          <div className='container d-flex align-items-center justify-content-between'>
            <Link
              className='navbar-brand fw-semibold text-white text-decoration-none'
              to='/'
            >
              Blockchain
            </Link>
            <div className='d-flex gap-3'>
              <Link className='nav-link text-white' to='/'>
                Home
              </Link>
              <Link className='nav-link text-white' to='/blocks'>
                Blocks
              </Link>
              <Link className='nav-link text-white' to='/conduct-transaction'>
                Conduct a Transaction
              </Link>
              <Link className='nav-link text-white' to='/transaction-pool'>
                Transaction Pool
              </Link>
            </div>
          </div>
        </nav>

        <main className='container py-4'>
          <Routes>
            <Route
              path='/'
              element={
                <div className='card shadow-sm border-0 mb-4'>
                  <div className='card-body'>
                    <h1 className='h4 card-title mb-3'>
                      Welcome to the blockchain
                    </h1>
                    <div className='row g-3'>
                      <div className='col-md-8'>
                        <div className='text-muted small text-uppercase'>
                          Address
                        </div>
                        <div className='mono'>{address}</div>
                      </div>
                      <div className='col-md-4'>
                        <div className='text-muted small text-uppercase'>
                          Balance
                        </div>
                        <div className='fs-4 fw-semibold text-success'>
                          {balance}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              }
            />
            <Route path='/blocks' element={<Blocks />} />
            <Route
              path='/conduct-transaction'
              element={<ConductTransaction />}
            />
            <Route path='/transaction-pool' element={<TransactionPool />} />
          </Routes>
        </main>
      </div>
    )
  }
}

export default App

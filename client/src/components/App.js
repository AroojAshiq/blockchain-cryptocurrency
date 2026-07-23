import React, { Component } from 'react'
import { connect } from 'react-redux'
import { Link, Route, Routes } from 'react-router-dom'
import { Button } from 'react-bootstrap'
import { fetchWalletInfo } from '../actions'
import {
  clearStoredAccessSecret,
  getStoredAccessSecret,
  verifyAccessSecret,
} from '../auth'
import Blocks from './Blocks'
import ConductTransaction from './ConductTransaction'
import TransactionPool from './TransactionPool'
import Unlock from './Unlock'

class App extends Component {
  state = {
    unlocked: false,
    checkingSession: Boolean(getStoredAccessSecret()),
  }

  componentDidMount() {
    window.addEventListener('cryptochain:unauthorized', this.lock)
    this.restoreSession()
  }

  componentWillUnmount() {
    window.removeEventListener('cryptochain:unauthorized', this.lock)
  }

  restoreSession = async () => {
    const secret = getStoredAccessSecret()
    if (!secret) {
      this.setState({ checkingSession: false, unlocked: false })
      return
    }

    try {
      await verifyAccessSecret(secret)
      this.setState({ unlocked: true, checkingSession: false }, () => {
        if (!this.props.wallet.loaded) {
          this.props.fetchWalletInfo()
        }
      })
    } catch (error) {
      clearStoredAccessSecret()
      this.setState({ unlocked: false, checkingSession: false })
    }
  }

  lock = () => {
    clearStoredAccessSecret()
    this.setState({ unlocked: false, checkingSession: false })
  }

  handleUnlocked = () => {
    this.setState({ unlocked: true, checkingSession: false }, () => {
      this.props.fetchWalletInfo()
    })
  }

  render() {
    if (this.state.checkingSession) {
      return (
        <div className='loading-shell'>
          <div className='text-muted'>Checking access…</div>
        </div>
      )
    }

    if (!this.state.unlocked) {
      return <Unlock onUnlocked={this.handleUnlocked} />
    }

    const { address, balance } = this.props.wallet

    return (
      <div className='app-shell'>
        <nav className='navbar navbar-dark app-nav'>
          <div className='container d-flex align-items-center justify-content-between flex-wrap gap-2'>
            <Link
              className='navbar-brand fw-semibold text-decoration-none'
              to='/'
            >
              Crypto<span>Chain</span>
            </Link>
            <div className='d-flex align-items-center flex-wrap gap-1'>
              <Link className='nav-link' to='/'>
                Home
              </Link>
              <Link className='nav-link' to='/blocks'>
                Blocks
              </Link>
              <Link className='nav-link' to='/conduct-transaction'>
                Conduct a Transaction
              </Link>
              <Link className='nav-link' to='/transaction-pool'>
                Transaction Pool
              </Link>
              <Button size='sm' variant='outline-light' onClick={this.lock}>
                Lock
              </Button>
            </div>
          </div>
        </nav>

        <main className='container app-main'>
          <Routes>
            <Route
              path='/'
              element={
                <div className='card mb-4'>
                  <div className='card-body p-4'>
                    <h1 className='h4 card-title mb-4'>
                      Welcome to the blockchain
                    </h1>
                    <div className='row g-4'>
                      <div className='col-md-8'>
                        <div className='panel-label mb-2'>Address</div>
                        <div className='mono'>{address}</div>
                      </div>
                      <div className='col-md-4'>
                        <div className='panel-label mb-2'>Balance</div>
                        <div className='balance-value'>{balance}</div>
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

export default connect(({ wallet }) => ({ wallet }), { fetchWalletInfo })(App)

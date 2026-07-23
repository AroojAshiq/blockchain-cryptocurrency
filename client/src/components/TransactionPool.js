import React, { Component } from 'react'
import { connect } from 'react-redux'
import { Link } from 'react-router-dom'
import { Button, ProgressBar } from 'react-bootstrap'
import { io } from 'socket.io-client'
import API_URL from '../../config'
import { apiFetch, createAuthorizedSocketOptions } from '../auth'
import { fetchKnownAddresses, fetchWalletInfo } from '../actions'
import Transaction from './Transaction'

class TransactionPool extends Component {
  state = {
    transactionPoolMap: {},
    mining: false,
    miningProgress: null,
  }

  fetchMineTransactions = () => {
    if (this.state.mining) return

    this.setState({
      mining: true,
      miningProgress: {
        status: 'started',
        nonce: 0,
        difficulty: 0,
        hash: '',
        elapsedMs: 0,
        targetMs: 0,
      },
    })

    apiFetch('/api/mine-transactions')
      .then((response) => {
        if (response.status === 200) {
          this.props.fetchWalletInfo()
          this.props.fetchKnownAddresses()
          window.location.href = '/blocks'
        } else {
          alert('The mine-transactions request did not complete.')
          this.setState({ mining: false, miningProgress: null })
        }
      })
      .catch(() => {
        alert('The mine-transactions request did not complete.')
        this.setState({ mining: false, miningProgress: null })
      })
  }

  async componentDidMount() {
    const socketOptions = await createAuthorizedSocketOptions()
    this.socket = API_URL ? io(API_URL, socketOptions) : io(socketOptions)

    this.socket.on('connect_error', (error) => {
      if (String(error.message).toLowerCase().includes('unauthorized')) {
        window.dispatchEvent(new CustomEvent('cryptochain:unauthorized'))
      }
    })

    this.socket.on('transactionPoolMap', (transactionPoolMap) => {
      this.setState({ transactionPoolMap })
    })

    this.socket.on('miningProgress', (miningProgress) => {
      if (miningProgress.status === 'idle') {
        this.setState({ mining: false, miningProgress: null })
        return
      }

      this.setState({
        mining: miningProgress.status !== 'error',
        miningProgress,
      })
    })
  }

  componentWillUnmount() {
    if (this.socket) {
      this.socket.disconnect()
    }
  }

  renderMiningProgress() {
    const { miningProgress } = this.state
    if (!miningProgress || miningProgress.status === 'idle') return null

    const {
      status,
      nonce = 0,
      difficulty = 0,
      hash = '',
      elapsedMs = 0,
      targetMs = 0,
      message,
    } = miningProgress

    const elapsedSeconds = (elapsedMs / 1000).toFixed(1)
    const targetSeconds = targetMs ? (targetMs / 1000).toFixed(0) : '—'
    const hashRate =
      elapsedMs > 0 ? Math.round((nonce / elapsedMs) * 1000) : 0
    const progressPct = targetMs
      ? Math.min(100, Math.round((elapsedMs / targetMs) * 100))
      : 0

    return (
      <div className='mining-progress mt-3 mb-3'>
        <h4>Proof-of-Work in progress</h4>
        <p className='text-muted mb-2'>
          Status: <strong>{status}</strong>
          {message ? ` — ${message}` : ''}
        </p>
        <ProgressBar
          now={status === 'complete' ? 100 : progressPct}
          animated={status === 'mining' || status === 'started'}
          label={`${elapsedSeconds}s / ~${targetSeconds}s`}
          className='mb-3'
        />
        <div className='mono'>
          <div>nonce: {nonce.toLocaleString()}</div>
          <div>difficulty: {difficulty}</div>
          <div>hash rate: {hashRate.toLocaleString()} H/s</div>
          <div>current hash: {hash || '…'}</div>
        </div>
      </div>
    )
  }

  render() {
    const { mining } = this.state

    const transactions = Object.values(this.state.transactionPoolMap)

    return (
      <div>
        <div className='page-header'>
          <Link to='/'>← Home</Link>
          <h3>Transaction Pool</h3>
        </div>
        {transactions.length === 0 ? (
          <div className='text-muted mb-3'>No pending transactions.</div>
        ) : (
          transactions.map((transaction) => (
            <Transaction key={transaction.id} transaction={transaction} />
          ))
        )}
        {this.renderMiningProgress()}
        <Button
          variant='danger'
          onClick={this.fetchMineTransactions}
          disabled={mining}
          className='mt-2'
        >
          {mining ? 'Mining…' : 'Mine the Transactions'}
        </Button>
      </div>
    )
  }
}

export default connect(null, { fetchWalletInfo, fetchKnownAddresses })(
  TransactionPool,
)

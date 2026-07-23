import React, { Component } from 'react'
import { Link } from 'react-router-dom'
import { Button } from 'react-bootstrap'
import API_URL from '../../config'
import Transaction from './Transaction'

const POLL_INTERVAL_MS = 10000

class TransactionPool extends Component {
  state = {
    transactionPoolMap: {},
  }

  fetchTransactionPoolMap = () => {
    fetch(`${API_URL}/api/transaction-pool-map`)
      .then((response) => response.json())
      .then((json) => {
        this.setState({ transactionPoolMap: json })
      })
  }

  fetchMineTransactions = () => {
    fetch(`${API_URL}/api/mine-transactions`).then((response) => {
      if (response.status === 200) {
        alert('Success')
        window.location.href = '/blocks'
      } else {
        alert('The mine-transactions request did not complete.')
      }
    })
  }

  componentDidMount() {
    this.fetchTransactionPoolMap()

    this.fetchPoolMapInterval = setInterval(
      () => this.fetchTransactionPoolMap(),
      POLL_INTERVAL_MS,
    )
  }

  componentWillUnmount() {
    clearInterval(this.fetchPoolMapInterval)
  }

  render() {
    return (
      <div>
        <Link to='/'>Home</Link>
        <h3 className='mt-3'>Transaction Pool</h3>
        {Object.values(this.state.transactionPoolMap).map((transaction) => {
          return (
            <div key={transaction.id}>
              <hr />
              <Transaction transaction={transaction} />
            </div>
          )
        })}
        <hr />
        <Button variant='danger' onClick={this.fetchMineTransactions}>
          Mine the Transactions
        </Button>
      </div>
    )
  }
}

export default TransactionPool

import React, { Component } from 'react'
import { connect } from 'react-redux'
import { Button, Form, FormGroup, Label, Input } from 'reactstrap'
import { Link, useNavigate } from 'react-router-dom'
import { apiFetch } from '../auth'
import { fetchKnownAddresses, fetchWalletInfo } from '../actions'

class ConductTransaction extends Component {
  state = { recipient: '', amount: 0 }

  componentDidMount() {
    if (!this.props.knownAddresses.loaded) {
      this.props.fetchKnownAddresses()
    }
  }

  updateRecipient = (event) => {
    this.setState({ recipient: event.target.value })
  }

  updateAmount = (event) => {
    this.setState({ amount: Number(event.target.value) })
  }

  conductTransaction = () => {
    const { recipient, amount } = this.state
    apiFetch('/api/transactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ recipient, amount }),
    })
      .then(async (response) => {
        const text = await response.text()
        let json = {}
        if (text) {
          try {
            json = JSON.parse(text)
          } catch (error) {
            throw new Error(
              response.ok
                ? 'Server returned an invalid response'
                : `Request failed: ${response.status}`,
            )
          }
        }
        if (!response.ok) {
          throw new Error(json.message || `Request failed: ${response.status}`)
        }
        return json
      })
      .then((json) => {
        alert(json.message || json.type)
        this.props.fetchWalletInfo()
        this.props.fetchKnownAddresses()
        this.props.navigate('/transaction-pool')
      })
      .catch((error) => {
        alert(error.message)
      })
  }

  render() {
    const { addresses } = this.props.knownAddresses
    const { recipient, amount } = this.state

    return (
      <div className='ConductTransaction'>
        <div className='page-header'>
          <Link to='/'>← Back to Home</Link>
          <h3>Conduct a Transaction</h3>
        </div>

        <div className='card mb-4'>
          <div className='card-body p-4'>
            <Form>
              <FormGroup>
                <Label for='recipient'>Recipient</Label>
                <Input
                  id='recipient'
                  type='text'
                  value={recipient}
                  onChange={this.updateRecipient}
                />
              </FormGroup>
              <FormGroup>
                <Label for='amount'>Amount</Label>
                <Input
                  id='amount'
                  type='number'
                  value={amount}
                  onChange={this.updateAmount}
                />
              </FormGroup>
              <Button
                color='primary'
                type='button'
                onClick={this.conductTransaction}
                className='mt-2'
              >
                Submit
              </Button>
            </Form>
          </div>
        </div>

        <h4 className='known-addresses-title'>Known Addresses</h4>
        {addresses.length === 0 ? (
          <div className='text-muted'>No known addresses yet.</div>
        ) : (
          <div className='address-list'>
            {addresses.map((address) => (
              <div key={address} className='mono'>
                {address}
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }
}

function ConductTransactionWithNavigate(props) {
  const navigate = useNavigate()
  return <ConductTransaction {...props} navigate={navigate} />
}

export default connect(({ knownAddresses }) => ({ knownAddresses }), {
  fetchKnownAddresses,
  fetchWalletInfo,
})(ConductTransactionWithNavigate)

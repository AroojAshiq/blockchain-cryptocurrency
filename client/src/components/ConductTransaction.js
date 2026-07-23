import React, { Component } from 'react'
import { Button, Form, FormGroup, Label, Input } from 'reactstrap'
import { Link, useNavigate } from 'react-router-dom'
import API_URL from '../../config'

class ConductTransaction extends Component {
  state = { recipient: '', amount: 0, knownAddresses: [] }

  componentDidMount() {
    fetch(`${API_URL}/api/known-addresses`)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Request failed: ${response.status}`)
        }
        return response.json()
      })
      .then((json) => {
        this.setState({ knownAddresses: json })
      })
      .catch((error) => {
        console.error('Failed to fetch known addresses:', error)
      })
  }

  updateRecipient = (event) => {
    this.setState({ recipient: event.target.value })
  }

  updateAmount = (event) => {
    this.setState({ amount: Number(event.target.value) })
  }

  conductTransaction = () => {
    const { recipient, amount } = this.state
    fetch(`${API_URL}/api/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ recipient, amount }),
    })
      .then((response) => {
        return response.json().then((json) => {
          if (!response.ok) {
            throw new Error(json.message || `Request failed: ${response.status}`)
          }
          return json
        })
      })
      .then((json) => {
        alert(json.message || json.type)
        this.props.navigate('/transaction-pool')
      })
      .catch((error) => {
        alert(error.message)
      })
  }

  render() {
    const { knownAddresses, recipient, amount } = this.state

    return (
      <div className='ConductTransaction'>
        <Link to='/'>Back to Home</Link>
        <h3>Conduct a Transaction</h3>
        <br />
        <h4>Known Addresses</h4>
        <div>
          {knownAddresses.length === 0 ? (
            <div className='text-muted'>No known addresses yet.</div>
          ) : (
            knownAddresses.map((address) => (
              <div key={address}>
                <div>{address}</div>
                <br />
              </div>
            ))
          )}
        </div>
        <br />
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
          <Button type='button' onClick={this.conductTransaction}>
            Submit
          </Button>
        </Form>
      </div>
    )
  }
}

function ConductTransactionWithNavigate(props) {
  const navigate = useNavigate()
  return <ConductTransaction {...props} navigate={navigate} />
}

export default ConductTransactionWithNavigate

import React, { Component } from 'react'
import { Alert, Button, Form, FormGroup, Input, Label } from 'reactstrap'
import API_URL from '../../config'
import {
  getStoredAccessSecret,
  verifyAccessSecret,
} from '../auth'

class Unlock extends Component {
  state = {
    accessKey: getStoredAccessSecret() || '',
    defaultKey: null,
    error: '',
    submitting: false,
  }

  componentDidMount() {
    this.loadAuthInfo()
  }

  loadAuthInfo = async () => {
    try {
      const response = await fetch(`${API_URL}/api/auth/info`)
      if (!response.ok) return
      const body = await response.json()
      if (body.usingDefault && body.defaultKey) {
        this.setState((state) => ({
          defaultKey: body.defaultKey,
          accessKey: state.accessKey || body.defaultKey,
        }))
      }
    } catch {
      // Ignore — unlock still works with a manually entered key.
    }
  }

  updateAccessKey = (event) => {
    this.setState({ accessKey: event.target.value, error: '' })
  }

  submit = async (event) => {
    event.preventDefault()
    const accessKey = this.state.accessKey.trim()

    if (!accessKey) {
      this.setState({ error: 'Enter the node access key.' })
      return
    }

    this.setState({ submitting: true, error: '' })

    try {
      await verifyAccessSecret(accessKey)
      this.props.onUnlocked()
    } catch (error) {
      this.setState({
        error: error.message || 'Unable to verify access key.',
        submitting: false,
      })
      return
    }

    this.setState({ submitting: false })
  }

  render() {
    const { accessKey, defaultKey, error, submitting } = this.state

    return (
      <div className='unlock-shell'>
        <div className='container unlock-card'>
          <div className='card'>
            <div className='card-body'>
              <div className='panel-label mb-2'>CryptoChain</div>
              <h1 className='h4 mb-2'>Permissioned Access</h1>
              <p className='text-muted mb-4'>
                Enter this node&apos;s access key to use the frontend and call
                its APIs.
              </p>
              <Form onSubmit={this.submit}>
                <FormGroup>
                  <Label for='accessKey'>Access key</Label>
                  <Input
                    id='accessKey'
                    type='password'
                    autoComplete='current-password'
                    value={accessKey}
                    onChange={this.updateAccessKey}
                    disabled={submitting}
                  />
                </FormGroup>
                {error ? <Alert color='danger'>{error}</Alert> : null}
                <Button
                  color='primary'
                  type='submit'
                  disabled={submitting}
                  className='w-100 mt-2'
                >
                  {submitting ? 'Verifying…' : 'Unlock'}
                </Button>
              </Form>
              <p className='small text-muted mt-3 mb-0'>
                {defaultKey ? (
                  <>
                    Local default key:{' '}
                    <code className='mono'>{defaultKey}</code>
                  </>
                ) : (
                  <>
                    This node uses a custom <code>API_ACCESS_SECRET</code>. Use
                    that key (see the server console), not the built-in
                    default.
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  }
}

export default Unlock

import React, { Component } from 'react'
import { Button } from 'react-bootstrap'
import { apiFetch } from '../auth'
import Block from './Block'

class Blocks extends Component {
  state = { blocks: [], paginatedId: 1, blocksLength: 0 }

  componentDidMount() {
    apiFetch('/api/blocks/length')
      .then((response) => response.json())
      .then((json) => this.setState({ blocksLength: json }))

    this.fetchPaginatedBlocks(this.state.paginatedId)()
  }

  fetchPaginatedBlocks = (paginatedId) => () => {
    apiFetch(`/api/blocks/${paginatedId}`)
      .then((response) => response.json())
      .then((json) => this.setState({ blocks: json }))
  }

  downloadBlockchain = () => {
    apiFetch('/api/blocks/download')
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Download failed: ${response.status}`)
        }

        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = 'blockchain.json'
        document.body.appendChild(link)
        link.click()
        link.remove()
        window.URL.revokeObjectURL(url)
      })
      .catch((error) => {
        alert(error.message)
      })
  }

  render() {
    console.log('this.state', this.state)

    return (
      <div>
        <div className='page-header d-flex align-items-center justify-content-between flex-wrap gap-3'>
          <h3>Blocks</h3>
          <Button variant='primary' onClick={this.downloadBlockchain}>
            Download Blockchain
          </Button>
        </div>
        <div className='mb-3'>
          {[...Array(Math.ceil(this.state.blocksLength / 5)).keys()].map(
            (key) => {
              const paginatedId = key + 1

              return (
                <span
                  key={key}
                  onClick={this.fetchPaginatedBlocks(paginatedId)}
                >
                  <Button size='sm' variant='danger' className='page-btn'>
                    {paginatedId}
                  </Button>
                </span>
              )
            },
          )}
        </div>
        {this.state.blocks.map((block) => {
          return <Block key={block.hash} block={block} />
        })}
      </div>
    )
  }
}

export default Blocks

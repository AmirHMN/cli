import {expect} from 'chai'
import {AxiosError, AxiosHeaders} from 'axios'
import {handleApiError, isEmptyObject, isObject} from '../../src/helper.js'

function axiosErrorWithResponse(status: number, data: unknown): AxiosError {
  const error = new AxiosError('Request failed')
  error.response = {
    status,
    statusText: '',
    data,
    headers: new AxiosHeaders(),
    config: {headers: new AxiosHeaders()},
  }
  return error
}

function axiosNetworkError(code: string): AxiosError {
  const error = new AxiosError('Network Error', code)
  error.request = {}
  return error
}

// The predicates under test must handle undefined explicitly.
const UNDEFINED = undefined

describe('helper', () => {
  describe('isObject', () => {
    it('accepts plain objects', () => {
      expect(isObject({})).to.equal(true)
      expect(isObject({a: 1})).to.equal(true)
    })

    it('rejects null, undefined, arrays and primitives', () => {
      expect(isObject(null)).to.equal(false)
      expect(isObject(UNDEFINED)).to.equal(false)
      expect(isObject([])).to.equal(false)
      expect(isObject('x')).to.equal(false)
      expect(isObject(1)).to.equal(false)
    })
  })

  describe('isEmptyObject', () => {
    it('is true only for an empty plain object', () => {
      expect(isEmptyObject({})).to.equal(true)
      expect(isEmptyObject({a: 1})).to.equal(false)
    })

    it('is false for null and undefined', () => {
      expect(isEmptyObject(null)).to.equal(false)
      expect(isEmptyObject(UNDEFINED)).to.equal(false)
    })
  })

  describe('handleApiError', () => {
    it('maps 401 to a re-login instruction', () => {
      const info = handleApiError(axiosErrorWithResponse(401, {}), 'fallback')
      expect(info.status).to.equal(401)
      expect(info.message).to.contain('chabok login')
    })

    it('names the service on 404 when given one', () => {
      const info = handleApiError(axiosErrorWithResponse(404, {}), 'fallback', {serviceName: 'my-app'})
      expect(info.message).to.contain("'my-app'")
    })

    it('does not prefix the message with context labels', () => {
      const info = handleApiError(axiosErrorWithResponse(404, {}), 'fallback', {
        serviceName: 'my-app',
        operation: 'Stop Service',
      })
      expect(info.message).to.not.contain('[Service:')
      expect(info.message).to.not.contain('[Operation:')
      // ...but the context is still available for debug output.
      expect(info.serviceName).to.equal('my-app')
      expect(info.operation).to.equal('Stop Service')
    })

    it('appends a detail message from the response body', () => {
      const info = handleApiError(axiosErrorWithResponse(400, {message: 'plan not allowed'}), 'fallback')
      expect(info.message).to.contain('plan not allowed')
      expect(info.details).to.equal('plan not allowed')
    })

    it('explains connection refusal without blaming the server', () => {
      const info = handleApiError(axiosNetworkError('ECONNREFUSED'), 'fallback')
      expect(info.code).to.equal('ECONNREFUSED')
      expect(info.message).to.contain('Connection refused')
    })

    it('reports certificate failures as TLS errors, not generic network errors', () => {
      const info = handleApiError(axiosNetworkError('DEPTH_ZERO_SELF_SIGNED_CERT'), 'fallback')
      expect(info.code).to.equal('DEPTH_ZERO_SELF_SIGNED_CERT')
      expect(info.message).to.contain('TLS error')
      expect(info.message).to.contain('CHABOK_INSECURE_TLS')
    })

    it('falls back to the default message for unknown errors', () => {
      const info = handleApiError({}, 'something went wrong')
      expect(info.message).to.equal('something went wrong')
    })
  })
})

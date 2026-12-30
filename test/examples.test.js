'use strict'

const { test } = require('node:test')
const { readdirSync } = require('node:fs')
const path = require('node:path')
const diagnostics = require('node:diagnostics_channel')
const Swagger = require('@apidevtools/swagger-parser')

const examples = path.join(__dirname, '../examples')

// The examples create their own instance, and listen as soon as they are loaded.
async function load (t, name) {
  const file = path.join(examples, name)
  delete require.cache[file]
  let fastify
  const onInit = (message) => {
    fastify = message.fastify
    fastify.listen = () => {}
  }
  diagnostics.subscribe('fastify.initialization', onInit)
  t.after(() => diagnostics.unsubscribe('fastify.initialization', onInit))
  require(file)
  t.after(() => fastify.close())
  await fastify.ready()
  return fastify
}

const paths = {
  'collection-format.js': ['/'],
  'dynamic-openapi.js': ['/some-route/{id}', '/subscribe'],
  'dynamic-overwrite-endpoint.js': ['/some-route/{id}'],
  'dynamic-swagger.js': ['/some-route/{id}'],
  'json-in-querystring.js': ['/'],
  'static-json-file.js': ['/status'],
  'static-yaml-file.js': ['/status']
}

// Used by the other tests, these do not start a server.
const fixtures = ['example-static-specification.js', 'options.js']

for (const name of readdirSync(examples)) {
  if (!name.endsWith('.js') || fixtures.includes(name)) continue

  test(`${name} starts and documents its routes`, async (t) => {
    const fastify = await load(t, name)
    const swaggerObject = fastify.swagger()
    t.assert.deepStrictEqual(Object.keys(swaggerObject.paths), paths[name])
    await Swagger.validate(swaggerObject)
  })
}

for (const name of ['dynamic-openapi.js', 'dynamic-swagger.js']) {
  test(`${name} replies as its schema says`, async (t) => {
    const fastify = await load(t, name)
    for (const method of ['PUT', 'POST']) {
      const response = await fastify.inject({ method, url: '/some-route/1', payload: { hello: 'world' } })
      t.assert.strictEqual(response.statusCode, 201)
      t.assert.deepStrictEqual(response.json(), { hello: 'Hello world' })
    }
  })
}

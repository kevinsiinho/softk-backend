import {inject, lifeCycleObserver, LifeCycleObserver} from '@loopback/core';
import {juggler} from '@loopback/repository';
import * as dotenv from 'dotenv';

// En local carga las variables desde el archivo .env (que no se sube a git).
// En Render no hay .env: la variable se define en el panel "Environment".
dotenv.config({quiet: true});

const mongoUrl = process.env.MONGODB_URL;
if (!mongoUrl) {
  throw new Error(
    'Falta la variable de entorno MONGODB_URL con la cadena de conexión a MongoDB. ' +
      'En local defínela en el archivo .env; en Render, en Environment.',
  );
}

const config = {
  name: 'dbcuenta',
  connector: 'mongodb',
  url: mongoUrl,
  useNewUrlParser: true,
};

// Observe application's life cycle to disconnect the datasource when
// application is stopped. This allows the application to be shut down
// gracefully. The `stop()` method is inherited from `juggler.DataSource`.
// Learn more at https://loopback.io/doc/en/lb4/Life-cycle.html
@lifeCycleObserver('datasource')
export class DbDataSource extends juggler.DataSource
  implements LifeCycleObserver {
  static dataSourceName = 'DB';
  static readonly defaultConfig = config;

  constructor(
    @inject('datasources.config.DB', {optional: true})
    dsConfig: object = config,
  ) {
    super(dsConfig);
  }
}

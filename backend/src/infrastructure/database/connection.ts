import { Sequelize } from "sequelize";
import { config } from "../../config/env";

export const sequelize = config.databaseUrl
  ? new Sequelize(config.databaseUrl, {
      dialect: "postgres",
      logging: config.nodeEnv === "development" ? false : false,
      timezone: "+00:00",
      define: { underscored: true, freezeTableName: true },
      pool: { min: 0, max: 10, acquire: 30000, idle: 10000 },
    })
  : new Sequelize(config.database.name!, config.database.user!, config.database.password!, {
      dialect: "postgres",
      host: config.database.host,
      port: config.database.port,
      logging: false,
      timezone: "+00:00",
      define: { underscored: true, freezeTableName: true },
      pool: { min: 0, max: 10, acquire: 30000, idle: 10000 },
    });

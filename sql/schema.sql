CREATE OR REPLACE FUNCTION trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Creazione della tabella Station
CREATE TABLE IF NOT EXISTS Station (
    station_id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    city VARCHAR(100),
    country_code CHAR(2),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Trigger per Station
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgname = 'set_timestamp_station' AND
              tgrelid = 'station'::regclass
    ) THEN
        CREATE TRIGGER set_timestamp_station
        BEFORE UPDATE ON Station
        FOR EACH ROW
        EXECUTE PROCEDURE trigger_set_timestamp();
    END IF;
END $$;

-- Creazione della tabella Platform
CREATE TABLE IF NOT EXISTS Platform (
    platform_id SERIAL PRIMARY KEY,
    station_id INTEGER NOT NULL REFERENCES Station(station_id) ON DELETE CASCADE,
    platform_number VARCHAR(10) NOT NULL,
    status VARCHAR(50) DEFAULT 'AVAILABLE',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (station_id, platform_number)
);

-- Trigger per Platform
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgname = 'set_timestamp_platform' AND
              tgrelid = 'platform'::regclass
    ) THEN
        CREATE TRIGGER set_timestamp_platform
        BEFORE UPDATE ON Platform
        FOR EACH ROW
        EXECUTE PROCEDURE trigger_set_timestamp();
    END IF;
END $$;

-- Creazione della tabella Train
CREATE TABLE IF NOT EXISTS Train (
    train_id VARCHAR(7) NOT NULL PRIMARY KEY,
    type VARCHAR(100),
    operator VARCHAR(100),
    last_position VARCHAR(5),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Trigger per Train
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgname = 'set_timestamp_train' AND
              tgrelid = 'train'::regclass
    ) THEN
        CREATE TRIGGER set_timestamp_train
        BEFORE UPDATE ON Train
        FOR EACH ROW
        EXECUTE PROCEDURE trigger_set_timestamp();
    END IF;
END $$;

-- Modifica Platform per aggiungere la FK a Train ora che Train è creata
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'platform' AND column_name = 'current_train_id'
    ) THEN
        ALTER TABLE Platform
        ADD COLUMN current_train_id VARCHAR(7) REFERENCES Train(train_id) ON DELETE SET NULL;
    END IF;
END $$;

-- Tipo TRAIN_ROUTE_STATUS
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'train_route_status') THEN
        CREATE TYPE TRAIN_ROUTE_STATUS AS ENUM ('SCHEDULED', 'ON_TIME', 'DELAYED', 'CANCELLED', 'ARRIVED', 'DEPARTED', 'APPROACHING', 'BOARDING');
    END IF;
END $$;

-- Creazione della tabella TrainRoute
CREATE TABLE IF NOT EXISTS TrainRoute (
    route_stop_id SERIAL PRIMARY KEY,
    train_id VARCHAR(7) NOT NULL REFERENCES Train(train_id) ON DELETE CASCADE,
    from_station_id INTEGER NOT NULL REFERENCES Station(station_id) ON DELETE CASCADE,
    to_station_id INTEGER NOT NULL REFERENCES Station(station_id) ON DELETE CASCADE,
    platform_id INTEGER REFERENCES Platform(platform_id) ON DELETE SET NULL,
    sequence_number INTEGER NOT NULL,
    scheduled_arrival_time TIMESTAMPTZ,
    scheduled_departure_time TIMESTAMPTZ,
    actual_arrival_time TIMESTAMPTZ,
    actual_departure_time TIMESTAMPTZ,
    status TRAIN_ROUTE_STATUS NOT NULL DEFAULT 'SCHEDULED',
    delay_arrival_minutes INTEGER DEFAULT 0,
    delay_departure_minutes INTEGER DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (train_id, sequence_number),
    UNIQUE (train_id, from_station_id), -- Un treno parte da una stazione solo una volta per un dato percorso
    UNIQUE (train_id, to_station_id) -- Un treno ferma solo una volta in una stazione per un dato percorso
);

-- Trigger per TrainRoute
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgname = 'set_timestamp_trainroute' AND
              tgrelid = 'trainroute'::regclass
    ) THEN
        CREATE TRIGGER set_timestamp_trainroute
        BEFORE UPDATE ON TrainRoute
        FOR EACH ROW
        EXECUTE PROCEDURE trigger_set_timestamp();
    END IF;
END $$;

-- Tipo ANNOUNCEMENT_MESSAGE_TYPE
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'announcement_message_type') THEN
        CREATE TYPE ANNOUNCEMENT_MESSAGE_TYPE AS ENUM ('INFO', 'WARNING', 'ALERT', 'UPDATE', 'CANCELLATION', 'SERVICE');
    END IF;
END $$;

-- Creazione della tabella Announcement
CREATE TABLE IF NOT EXISTS Announcement (
    announcement_id SERIAL PRIMARY KEY,
    station_id INTEGER REFERENCES Station(station_id) ON DELETE SET NULL,
    message_type ANNOUNCEMENT_MESSAGE_TYPE DEFAULT 'INFO',
    message_content_it TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    valid_from TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    valid_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Trigger per Announcement
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgname = 'set_timestamp_announcement' AND
              tgrelid = 'announcement'::regclass
    ) THEN
        CREATE TRIGGER set_timestamp_announcement
        BEFORE UPDATE ON Announcement
        FOR EACH ROW
        EXECUTE PROCEDURE trigger_set_timestamp();
    END IF;
END $$;

-- Tipo ENUM per lo stato del passaggio a livello
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'level_crossing_status') THEN
        CREATE TYPE LEVEL_CROSSING_STATUS AS ENUM (
            'OPEN', 
            'CLOSED', 
            'CLOSING',
            'OPENING',
            'OUT_OF_ORDER'
        );
    END IF;
END $$;

-- Creazione della tabella LevelCrossing
CREATE TABLE IF NOT EXISTS LevelCrossing (
    level_crossing_id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    description TEXT,
    current_status LEVEL_CROSSING_STATUS NOT NULL DEFAULT 'OPEN',
    last_status_change_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Trigger per updated_at sulla tabella LevelCrossing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgname = 'set_timestamp_levelcrossing' AND
              tgrelid = 'levelcrossing'::regclass
    ) THEN
        CREATE TRIGGER set_timestamp_levelcrossing
        BEFORE UPDATE ON LevelCrossing
        FOR EACH ROW
        EXECUTE PROCEDURE trigger_set_timestamp();
    END IF;
END $$;


-- Indici per ottimizzare le query
CREATE INDEX IF NOT EXISTS idx_trainroute_train_station ON TrainRoute(train_id, to_station_id);
CREATE INDEX IF NOT EXISTS idx_platform_station_id ON Platform(station_id);
CREATE INDEX IF NOT EXISTS idx_train_train_id ON Train(train_id);
CREATE INDEX IF NOT EXISTS idx_announcement_active_valid ON Announcement(is_active, valid_from, valid_until);
CREATE INDEX IF NOT EXISTS idx_levelcrossing_status ON LevelCrossing(current_status);
CREATE INDEX IF NOT EXISTS idx_levelcrossing_name ON LevelCrossing(name);

INSERT INTO Station (name, city, country_code) VALUES
('Bari Centrale', 'Bari', 'IT')
ON CONFLICT (name) DO NOTHING; -- Evita errore se la stazione esiste già

-- Qualche binario di esempio per Bari Centrale
DO $$
DECLARE
    bari_centrale_id INTEGER;
BEGIN
    SELECT station_id INTO bari_centrale_id FROM Station WHERE name = 'Bari Centrale';

    IF bari_centrale_id IS NOT NULL THEN
        INSERT INTO Platform (station_id, platform_number, status) VALUES
        (bari_centrale_id, '1', 'AVAILABLE'),
        (bari_centrale_id, '2 OVEST', 'AVAILABLE'),
        (bari_centrale_id, '10', 'MAINTENANCE')
        ON CONFLICT (station_id, platform_number) DO NOTHING; -- Evita errore se il binario esiste già
    ELSE
        RAISE NOTICE 'Stazione Bari Centrale non trovata, binari non inseriti.';
    END IF;
END $$;

-- Treni di esempio
INSERT INTO Train (train_id, type, operator, last_position) VALUES
('FR9650', 'Frecciarossa', 'Trenitalia', 'A1'),
('IC605', 'Intercity', 'Trenitalia', 'B2'),
('REG456', 'Regionale', 'Trenitalia', 'C3')
ON CONFLICT (train_id) DO NOTHING; -- Evita errore se il treno esiste già

INSERT INTO LevelCrossing (name, description, current_status) VALUES
('PL_KM10_LineaPrincipale', 'Passaggio a livello al chilometro 10 della linea principale', 'OPEN')
ON CONFLICT (name) DO NOTHING;

INSERT INTO LevelCrossing (name, description, current_status) VALUES
('PL_StazioneMerci', 'Passaggio a livello ingresso area merci della stazione X', 'CLOSED')
ON CONFLICT (name) DO NOTHING;

SELECT 'Schema created successfully with sample data!' AS status;
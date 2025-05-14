CREATE OR REPLACE FUNCTION trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Creazione della tabella Stations
CREATE TABLE IF NOT EXISTS Stations (
    station_id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    city VARCHAR(100),
    country_code CHAR(2),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Trigger per Stations
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgname = 'set_timestamp_stations' AND
              tgrelid = 'stations'::regclass
    ) THEN
        CREATE TRIGGER set_timestamp_stations
        BEFORE UPDATE ON Stations
        FOR EACH ROW
        EXECUTE PROCEDURE trigger_set_timestamp();
    END IF;
END $$;

-- Creazione della tabella Platforms
CREATE TABLE IF NOT EXISTS Platforms (
    platform_id SERIAL PRIMARY KEY,
    station_id INTEGER NOT NULL REFERENCES Stations(station_id) ON DELETE CASCADE,
    platform_number VARCHAR(10) NOT NULL,
    status VARCHAR(50) DEFAULT 'AVAILABLE',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (station_id, platform_number)
);

-- Trigger per Platforms
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgname = 'set_timestamp_platforms' AND
              tgrelid = 'platforms'::regclass
    ) THEN
        CREATE TRIGGER set_timestamp_platforms
        BEFORE UPDATE ON Platforms
        FOR EACH ROW
        EXECUTE PROCEDURE trigger_set_timestamp();
    END IF;
END $$;

-- Creazione della tabella Trains
CREATE TABLE IF NOT EXISTS Trains (
    train_id SERIAL PRIMARY KEY,
    train_number VARCHAR(50) NOT NULL UNIQUE,
    type VARCHAR(100),
    operator VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Trigger per Trains
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgname = 'set_timestamp_trains' AND
              tgrelid = 'trains'::regclass
    ) THEN
        CREATE TRIGGER set_timestamp_trains
        BEFORE UPDATE ON Trains
        FOR EACH ROW
        EXECUTE PROCEDURE trigger_set_timestamp();
    END IF;
END $$;

-- Modifica Platforms per aggiungere la FK a Trains ora che Trains è creata
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'platforms' AND column_name = 'current_train_id'
    ) THEN
        ALTER TABLE Platforms
        ADD COLUMN current_train_id INTEGER REFERENCES Trains(train_id) ON DELETE SET NULL;
    END IF;
END $$;

-- Tipo TRAIN_ROUTE_STATUS
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'train_route_status') THEN
        CREATE TYPE TRAIN_ROUTE_STATUS AS ENUM ('SCHEDULED', 'ON_TIME', 'DELAYED', 'CANCELLED', 'ARRIVED', 'DEPARTED', 'APPROACHING', 'BOARDING');
    END IF;
END $$;

-- Creazione della tabella TrainRoutes
CREATE TABLE IF NOT EXISTS TrainRoutes (
    route_stop_id SERIAL PRIMARY KEY,
    train_id INTEGER NOT NULL REFERENCES Trains(train_id) ON DELETE CASCADE,
    station_id INTEGER NOT NULL REFERENCES Stations(station_id) ON DELETE CASCADE,
    platform_id INTEGER REFERENCES Platforms(platform_id) ON DELETE SET NULL,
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
    UNIQUE (train_id, station_id) -- Un treno ferma solo una volta in una stazione per un dato percorso
);

-- Trigger per TrainRoutes
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgname = 'set_timestamp_trainroutes' AND
              tgrelid = 'trainroutes'::regclass
    ) THEN
        CREATE TRIGGER set_timestamp_trainroutes
        BEFORE UPDATE ON TrainRoutes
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

-- Creazione della tabella Announcements
CREATE TABLE IF NOT EXISTS Announcements (
    announcement_id SERIAL PRIMARY KEY,
    station_id INTEGER REFERENCES Stations(station_id) ON DELETE SET NULL,
    message_type ANNOUNCEMENT_MESSAGE_TYPE DEFAULT 'INFO',
    message_content_it TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    valid_from TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    valid_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Trigger per Announcements
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgname = 'set_timestamp_announcements' AND
              tgrelid = 'announcements'::regclass
    ) THEN
        CREATE TRIGGER set_timestamp_announcements
        BEFORE UPDATE ON Announcements
        FOR EACH ROW
        EXECUTE PROCEDURE trigger_set_timestamp();
    END IF;
END $$;

-- Indici per ottimizzare le query
CREATE INDEX IF NOT EXISTS idx_trainroutes_train_station ON TrainRoutes(train_id, station_id);
CREATE INDEX IF NOT EXISTS idx_platforms_station_id ON Platforms(station_id);
CREATE INDEX IF NOT EXISTS idx_trains_train_number ON Trains(train_number);
CREATE INDEX IF NOT EXISTS idx_announcements_active_valid ON Announcements(is_active, valid_from, valid_until);

INSERT INTO Stations (name, city, country_code) VALUES
('Bari Centrale', 'Bari', 'IT')
ON CONFLICT (name) DO NOTHING; -- Evita errore se la stazione esiste già

-- Qualche binario di esempio per Bari Centrale
DO $$
DECLARE
    bari_centrale_id INTEGER;
BEGIN
    SELECT station_id INTO bari_centrale_id FROM Stations WHERE name = 'Bari Centrale';

    IF bari_centrale_id IS NOT NULL THEN
        INSERT INTO Platforms (station_id, platform_number, status) VALUES
        (bari_centrale_id, '1', 'AVAILABLE'),
        (bari_centrale_id, '2 OVEST', 'AVAILABLE'),
        (bari_centrale_id, '10', 'MAINTENANCE')
        ON CONFLICT (station_id, platform_number) DO NOTHING; -- Evita errore se il binario esiste già
    ELSE
        RAISE NOTICE 'Stazione Roma Termini non trovata, binari non inseriti.';
    END IF;
END $$;

-- Treni di esempio
INSERT INTO Trains (train_number, type, operator) VALUES
('FR 9650', 'Frecciarossa', 'Trenitalia'),
('IC 605', 'Intercity', 'Trenitalia'),
('REG 12345', 'Regionale', 'Trenitalia')
ON CONFLICT (train_number) DO NOTHING; -- Evita errore se il treno esiste già

SELECT 'Schema created successfully with sample data!' AS status;
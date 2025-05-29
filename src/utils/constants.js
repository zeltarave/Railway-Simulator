const ANNOUNCEMENT_ALLOWED_SORT_COLUMNS = ['announcement_id', 'message_type', 'is_active', 'valid_from', 'valid_until', 'created_at', 'updated_at', 'station_id'];
const ANNOUNCEMENT_DEFAULT_SORT_BY = 'created_at';
const ANNOUNCEMENT_DEFAULT_ORDER = 'DESC';
const ANNOUNCEMENT_ALLOWED_TYPES = ['INFO', 'WARNING', 'ALERT', 'UPDATE', 'CANCELLATION', 'SERVICE'];

const PLATFORM_ALLOWED_SORT_COLUMNS = ['platform_id', 'platform_number', 'status', 'created_at', 'updated_at'];
const PLATFORM_DEFAULT_SORT_BY = 'platform_number';
const PLATFORM_DEFAULT_ORDER = 'ASC';
const PLATFORM_ALLOWED_STATUSES = ['AVAILABLE', 'OCCUPIED', 'MAINTENANCE', 'UNAVAILABLE', 'RESERVED'];

const STATION_ALLOWED_SORT_COLUMNS = ['station_id', 'name', 'city', 'country_code', 'created_at', 'updated_at'];
const STATION_DEFAULT_SORT_BY = 'name';
const STATION_DEFAULT_ORDER = 'ASC';

const TRAIN_ALLOWED_SORT_COLUMNS = ['train_id', 'type', 'operator', 'created_at', 'updated_at'];
const TRAIN_DEFAULT_SORT_BY = 'train_id';
const TRAIN_DEFAULT_ORDER = 'ASC';

const TRAIN_ROUTE_ALLOWED_SORT_COLUMNS = ['sequence_number', 'scheduled_arrival_time', 'scheduled_departure_time', 'status'];
const TRAIN_ROUTE_DEFAULT_SORT_BY = 'sequence_number';
const TRAIN_ROUTE_DEFAULT_ORDER = 'ASC';
const TRAIN_ROUTE_ALLOWED_STATUSES = [
    'SCHEDULED', 'ON_TIME', 'DELAYED', 'CANCELLED',
    'ARRIVED', 'DEPARTED', 'APPROACHING', 'BOARDING'
];

const LC_ALLOWED_STATUSES = ['OPEN', 'CLOSED', 'CLOSING', 'OPENING', 'OUT_OF_ORDER'];
const LC_ALLOWED_SORT_COLUMNS = ['level_crossing_id', 'name', 'current_status', 'last_status_change_at', 'created_at', 'updated_at'];
const LC_DEFAULT_SORT_BY = 'name';
const LC_DEFAULT_ORDER = 'ASC';


const UNIQUE_VIOLATION_PSQL_CODE = '23505'; // PostgreSQL error code for unique_violation
const FOREIGN_KEY_VIOLATION_PSQL_CODE = '23503'; // PostgreSQL error code for foreign_key_violation

module.exports = {
    ANNOUNCEMENT_ALLOWED_SORT_COLUMNS,
    ANNOUNCEMENT_DEFAULT_SORT_BY,
    ANNOUNCEMENT_DEFAULT_ORDER,
    ANNOUNCEMENT_ALLOWED_TYPES,
    PLATFORM_ALLOWED_SORT_COLUMNS,
    PLATFORM_DEFAULT_SORT_BY,
    PLATFORM_DEFAULT_ORDER,
    PLATFORM_ALLOWED_STATUSES,
    STATION_ALLOWED_SORT_COLUMNS,
    STATION_DEFAULT_SORT_BY,
    STATION_DEFAULT_ORDER,
    TRAIN_ALLOWED_SORT_COLUMNS,
    TRAIN_DEFAULT_SORT_BY,
    TRAIN_DEFAULT_ORDER,
    TRAIN_ROUTE_ALLOWED_SORT_COLUMNS,
    TRAIN_ROUTE_DEFAULT_SORT_BY,
    TRAIN_ROUTE_DEFAULT_ORDER,
    TRAIN_ROUTE_ALLOWED_STATUSES,
    LC_ALLOWED_STATUSES,
    LC_ALLOWED_SORT_COLUMNS,
    LC_DEFAULT_SORT_BY,
    LC_DEFAULT_ORDER,
    UNIQUE_VIOLATION_PSQL_CODE,
    FOREIGN_KEY_VIOLATION_PSQL_CODE
};
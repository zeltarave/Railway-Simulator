const stationController = require('../../controllers/station.controller');
const stationService = require('../../services/station.service');
const ApiError = require('../../utils/ApiError');

jest.mock('../../services/station.service');

describe('Station Controller - Unit Tests', () => {
  let mockRequest;
  let mockResponse;
  let mockNext;

  beforeEach(() => {
    mockRequest = {
      body: {},
      params: {},
      query: {},
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
      send: jest.fn(),
    };
    mockNext = jest.fn();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // --- Test per listStations ---
  describe('listStations', () => {
    it('dovrebbe restituire le stazioni e status 200 con la struttura corretta', async () => {
      const queryParams = { limit: '5', offset: '0', sortBy: 'name', order: 'ASC' };
      const optionsPassedToService = { limit: 5, offset: 0, sortBy: 'name', order: 'ASC' };
      const serviceResult = {
        stations: [{ station_id: '1', name: 'Stazione A' }],
        total: 1,
        limit: 5,
        offset: 0
      };
      mockRequest.query = queryParams;
      stationService.getAllStations.mockResolvedValue(serviceResult);

      await stationController.listStations(mockRequest, mockResponse, mockNext);

      expect(stationService.getAllStations).toHaveBeenCalledWith(optionsPassedToService);
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        ...serviceResult
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('dovrebbe passare undefined per limit e offset al servizio se non forniti', async () => {
      const queryParams = { sortBy: 'city' };
      const optionsPassedToService = { limit: undefined, offset: undefined, sortBy: 'city', order: undefined };
       const serviceResult = {
        stations: [], total: 0, limit: 10, offset: 0
      };
      mockRequest.query = queryParams;
      stationService.getAllStations.mockResolvedValue(serviceResult);


      await stationController.listStations(mockRequest, mockResponse, mockNext);

      expect(stationService.getAllStations).toHaveBeenCalledWith(optionsPassedToService);
      expect(mockResponse.status).toHaveBeenCalledWith(200);
       expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        ...serviceResult
      });
    });

    it('dovrebbe chiamare next con errore se il servizio fallisce', async () => {
      mockRequest.query = {};
      const serviceError = new Error('Errore del Servizio');
      stationService.getAllStations.mockRejectedValue(serviceError);

      await stationController.listStations(mockRequest, mockResponse, mockNext);

      expect(stationService.getAllStations).toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalledWith(serviceError);
    });
  });

  // --- Test per getStationDetails ---
  describe('getStationDetails', () => {
    it('dovrebbe restituire i dettagli della stazione e status 200 se trovata', async () => {
      const stationId = '1';
      const stationData = { station_id: 1, name: 'Stazione Trovata', city: 'Milano', country_code: 'IT' };
      mockRequest.params.stationId = stationId;
      stationService.getStationById.mockResolvedValue(stationData);

      await stationController.getStationDetails(mockRequest, mockResponse, mockNext);

      expect(stationService.getStationById).toHaveBeenCalledWith(parseInt(stationId, 10));
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        station: stationData
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('dovrebbe lanciare ApiError 404 se il servizio restituisce null (stazione non trovata)', async () => {
      const stationId = '999';
      mockRequest.params.stationId = stationId;
      stationService.getStationById.mockResolvedValue(null);

      await stationController.getStationDetails(mockRequest, mockResponse, mockNext);

      expect(stationService.getStationById).toHaveBeenCalledWith(parseInt(stationId, 10));
      expect(mockNext).toHaveBeenCalledWith(expect.any(ApiError));
      expect(mockNext.mock.calls[0][0].statusCode).toBe(404);
      expect(mockNext.mock.calls[0][0].message).toBe('Station not found');
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('dovrebbe chiamare next con errore se il servizio lancia un errore diverso da "non trovato"', async () => {
      const stationId = '1';
      mockRequest.params.stationId = stationId;
      const serviceError = new ApiError(500, 'Errore Interno Servizio');
      stationService.getStationById.mockRejectedValue(serviceError);

      await stationController.getStationDetails(mockRequest, mockResponse, mockNext);

      expect(stationService.getStationById).toHaveBeenCalledWith(parseInt(stationId, 10));
      expect(mockNext).toHaveBeenCalledWith(serviceError);
    });
  });

  // --- Test per addNewStation ---
  describe('addNewStation', () => {
    it('dovrebbe creare una nuova stazione, restituire 201 e la stazione creata', async () => {
      const newStationData = { name: 'Stazione Nuova', city: 'Roma', country_code: 'IT' };
      const createdStationFromService = { station_id: 123, ...newStationData, created_at: new Date(), updated_at: new Date() };
      mockRequest.body = newStationData;
      stationService.createStation.mockResolvedValue(createdStationFromService);

      await stationController.addNewStation(mockRequest, mockResponse, mockNext);

      expect(stationService.createStation).toHaveBeenCalledWith(newStationData);
      expect(mockResponse.status).toHaveBeenCalledWith(201);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        station: createdStationFromService
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('dovrebbe chiamare next con errore se il servizio createStation fallisce', async () => {
      mockRequest.body = { name: 'Stazione Errore', city: 'Napoli', country_code: 'IT' };
      const serviceError = new ApiError(409, 'Station with name "Stazione Errore" already exists');
      stationService.createStation.mockRejectedValue(serviceError);

      await stationController.addNewStation(mockRequest, mockResponse, mockNext);

      expect(stationService.createStation).toHaveBeenCalledWith(mockRequest.body);
      expect(mockNext).toHaveBeenCalledWith(serviceError);
    });
  });

  // --- Test per modifyStation ---
  describe('modifyStation', () => {
    it('dovrebbe aggiornare la stazione, restituire 200 e la stazione aggiornata', async () => {
      const stationId = '1';
      const stationDataToUpdate = { name: 'Nome Aggiornato', city: 'Nuova Città' };
      const updatedStationFromService = { station_id: 1, name: 'Nome Aggiornato', city: 'Nuova Città', country_code: 'IT' };
      mockRequest.params.stationId = stationId;
      mockRequest.body = stationDataToUpdate;
      stationService.updateStation.mockResolvedValue(updatedStationFromService);

      await stationController.modifyStation(mockRequest, mockResponse, mockNext);

      expect(stationService.updateStation).toHaveBeenCalledWith(parseInt(stationId, 10), stationDataToUpdate);
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        station: updatedStationFromService
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('dovrebbe chiamare next con errore se il servizio updateStation lancia un ApiError (es. 404)', async () => {
      const stationId = '999'; // ID non esistente
      const stationDataToUpdate = { name: 'Nome Inutile' };
      mockRequest.params.stationId = stationId;
      mockRequest.body = stationDataToUpdate;
      const serviceError = new ApiError(404, 'Station not found for update.');
      stationService.updateStation.mockRejectedValue(serviceError);

      await stationController.modifyStation(mockRequest, mockResponse, mockNext);

      expect(stationService.updateStation).toHaveBeenCalledWith(parseInt(stationId, 10), stationDataToUpdate);
      expect(mockNext).toHaveBeenCalledWith(serviceError);
    });
  });

  // --- Test per removeStation ---
  describe('removeStation', () => {
    it('dovrebbe eliminare la stazione e restituire 204 No Content', async () => {
      const stationId = '1';
      mockRequest.params.stationId = stationId;
      // deleteStation nel tuo servizio potrebbe restituire true/false o lanciare errore se non trovata
      // Assumiamo che se ha successo non restituisca nulla o true, e il controller non lo usa
      stationService.deleteStation.mockResolvedValue(true); // o mockResolvedValue(undefined)

      await stationController.removeStation(mockRequest, mockResponse, mockNext);

      expect(stationService.deleteStation).toHaveBeenCalledWith(parseInt(stationId, 10));
      expect(mockResponse.status).toHaveBeenCalledWith(204);
      expect(mockResponse.send).toHaveBeenCalled(); // .send() senza argomenti
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('dovrebbe chiamare next con errore se il servizio deleteStation lancia un ApiError (es. 404)', async () => {
      const stationId = '999'; // ID non esistente
      mockRequest.params.stationId = stationId;
      const serviceError = new ApiError(404, 'Station not found for deletion.');
      stationService.deleteStation.mockRejectedValue(serviceError);

      await stationController.removeStation(mockRequest, mockResponse, mockNext);

      expect(stationService.deleteStation).toHaveBeenCalledWith(parseInt(stationId, 10));
      expect(mockNext).toHaveBeenCalledWith(serviceError);
      expect(mockResponse.status).not.toHaveBeenCalled();
    });
  });
});
package com.kyf.knowyourfinance.controller;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.time.DateTimeException;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Every error path should answer with the right status and a message that is safe to show. */
class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    private static String message(ResponseEntity<Map<String, Object>> response) {
        return String.valueOf(response.getBody().get("message"));
    }

    @Test
    void anUnexpectedErrorIsAGenericFiveHundredThatLeaksNothing() {
        ResponseEntity<Map<String, Object>> response =
                handler.handleUnexpected(new IllegalStateException("jdbc:postgresql://secret-host/db password=hunter2"));

        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
        assertFalse(message(response).contains("secret-host"));
        assertFalse(message(response).contains("hunter2"));
    }

    @Test
    void aDateTheCalendarCannotHoldIsA400() {
        ResponseEntity<Map<String, Object>> response = handler.handleBadDate(new DateTimeException("Invalid value for MonthOfYear: 13"));

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("That date is not valid.", message(response));
    }

    @Test
    void aMissingUploadPartNamesThePart() {
        ResponseEntity<Map<String, Object>> response = handler.handleMissingPart(new MissingServletRequestPartException("file"));

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertTrue(message(response).contains("file"));
    }

    @Test
    void theWrongMethodIsA405AndTheWrongContentTypeIsA415() {
        assertEquals(HttpStatus.METHOD_NOT_ALLOWED,
                handler.handleWrongMethod(new HttpRequestMethodNotSupportedException("PATCH")).getStatusCode());
        assertEquals(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                handler.handleWrongMediaType(new HttpMediaTypeNotSupportedException("text/plain")).getStatusCode());
    }

    @Test
    void anUnknownPathIsA404() {
        assertEquals(HttpStatus.NOT_FOUND,
                handler.handleNotFound(new NoResourceFoundException(HttpMethod.GET, "/api/nope")).getStatusCode());
    }

    @Test
    void aConstraintViolationIsA409ThatDoesNotQuoteTheDatabase() {
        ResponseEntity<Map<String, Object>> response =
                handler.handleConflict(new DataIntegrityViolationException("duplicate key value violates unique constraint \"uk_secret\""));

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertFalse(message(response).contains("uk_secret"));
    }
}

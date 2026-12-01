package com.kyf.knowyourfinance.controller;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.time.DateTimeException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Without this class, an error anywhere in the app (a missing required
 * field, an oversized upload, an unexpected bug) would send the raw Java
 * exception and stack trace straight back to the frontend as the HTTP
 * response. That's unhelpful for the frontend (it gets Java internals
 * instead of a clean message to show the user) and, in a real
 * deployment, a security concern (stack traces can leak internal file
 * paths and structure).
 *
 * `@RestControllerAdvice` tells Spring: "watch every controller in the
 * app, and if one of these specific exception types gets thrown
 * anywhere, run this method instead of letting it crash through to a
 * raw error page." It's a single, central place for turning "something
 * went wrong" into a consistent, predictable JSON shape every time.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    /**
     * Fires when @Valid on a request body (e.g. TransactionController's
     * create()) finds a rule violation - a missing @NotNull field, a
     * blank @NotBlank field, etc. Instead of a generic 400 with no
     * detail, this collects exactly which field(s) failed and why, so
     * the frontend could eventually show "amount is required" right next
     * to the amount input instead of a vague "request failed."
     */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors().forEach(error ->
                fieldErrors.put(error.getField(), error.getDefaultMessage()));

        return ResponseEntity.badRequest().body(errorBody(
                "Validation failed", fieldErrors));
    }

    /**
     * Fires when an uploaded statement exceeds the 10MB limit set in
     * application.properties. Without this handler, that would surface
     * as a confusing low-level servlet error instead of a clear message.
     */
    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, Object>> handleUploadTooLarge(MaxUploadSizeExceededException ex) {
        return ResponseEntity.badRequest().body(errorBody(
                "Uploaded file is too large (10MB limit)", null));
    }

    /**
     * The catch-all: anything not handled above still becomes a clean
     * JSON error with a 500 status, instead of a raw stack trace. This
     * is intentionally generic - in a real deployment we would also log
     * the full exception server-side (not shown to the user) so it's
     * still debuggable, just not exposed.
     */
    /**
     * A missing or malformed query parameter (no userId, a month that is
     * not a number, a date in the wrong format) is the caller's mistake,
     * so it gets a 400 that names the parameter. Before this handler the
     * catch-all below turned these into a misleading 500 "something went
     * wrong", which the new StatementControllerTest caught.
     */
    @ExceptionHandler({MissingServletRequestParameterException.class, MethodArgumentTypeMismatchException.class})
    public ResponseEntity<Map<String, Object>> handleBadParameter(Exception ex) {
        String name = ex instanceof MissingServletRequestParameterException missing
                ? missing.getParameterName()
                : ((MethodArgumentTypeMismatchException) ex).getName();
        return ResponseEntity.badRequest().body(errorBody(
                "Missing or invalid request parameter: " + name, null));
    }

    /** The caller's request was wrong in a way we can explain, such as too many files. */
    @ExceptionHandler({BadUploadException.class, com.kyf.knowyourfinance.service.UnsupportedFileTypeException.class,
            com.kyf.knowyourfinance.service.StatementRejectedException.class})
    public ResponseEntity<Map<String, Object>> handleBadUpload(RuntimeException ex) {
        return ResponseEntity.badRequest().body(errorBody(ex.getMessage(), null));
    }

    @ExceptionHandler(org.springframework.web.server.ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> handleStatus(org.springframework.web.server.ResponseStatusException ex) {
        return ResponseEntity.status(ex.getStatusCode()).body(errorBody(ex.getReason(), null));
    }

    @ExceptionHandler(org.springframework.http.converter.HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> handleMalformedRequest() {
        return ResponseEntity.badRequest().body(errorBody("Malformed request.", null));
    }

    /** A required upload part (the "file" field) was left out of the request. */
    @ExceptionHandler(MissingServletRequestPartException.class)
    public ResponseEntity<Map<String, Object>> handleMissingPart(MissingServletRequestPartException ex) {
        return ResponseEntity.badRequest().body(errorBody(
                "Missing part of the request: " + ex.getRequestPartName(), null));
    }

    /** A date or month that the calendar cannot represent, such as month 13. */
    @ExceptionHandler(DateTimeException.class)
    public ResponseEntity<Map<String, Object>> handleBadDate(DateTimeException ex) {
        return ResponseEntity.badRequest().body(errorBody("That date is not valid.", null));
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<Map<String, Object>> handleWrongMethod(HttpRequestMethodNotSupportedException ex) {
        return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED).body(errorBody("That action is not allowed here.", null));
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<Map<String, Object>> handleWrongMediaType(HttpMediaTypeNotSupportedException ex) {
        return ResponseEntity.status(HttpStatus.UNSUPPORTED_MEDIA_TYPE).body(errorBody("That kind of content is not supported.", null));
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<Map<String, Object>> handleNotFound(NoResourceFoundException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(errorBody("Not found.", null));
    }

    /** Two requests changed the same row at once; the person can reload and try again. */
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, Object>> handleConflict(DataIntegrityViolationException ex) {
        log.warn("A database constraint refused a change: {}", ex.getMostSpecificCause().getMessage());
        return ResponseEntity.status(HttpStatus.CONFLICT).body(errorBody(
                "This changed in another request, or a value was too long. Reload and try again.", null));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleUnexpected(Exception ex) {
        // The person only sees a generic message, so the real cause has to land in the log.
        log.error("Unhandled error", ex);
        return ResponseEntity.internalServerError().body(errorBody(
                "Something went wrong processing the request", null));
    }

    private Map<String, Object> errorBody(String message, Map<String, String> fieldErrors) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("timestamp", Instant.now().toString());
        body.put("message", message);
        if (fieldErrors != null && !fieldErrors.isEmpty()) {
            body.put("fieldErrors", fieldErrors);
        }
        return body;
    }
}

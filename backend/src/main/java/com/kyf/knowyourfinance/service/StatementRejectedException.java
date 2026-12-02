package com.kyf.knowyourfinance.service;

/**
 * Thrown when an uploaded statement is readable but too big to import safely,
 * for example hundreds of thousands of rows. The message is written for the
 * person using the app, so it can be shown to them as it is.
 */
public class StatementRejectedException extends RuntimeException {

    public StatementRejectedException(String message) {
        super(message);
    }
}

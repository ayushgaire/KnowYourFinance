package com.kyf.knowyourfinance.controller;

import com.kyf.knowyourfinance.model.TransactionCategory;
import com.kyf.knowyourfinance.model.TransactionType;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.math.BigDecimal;

record TransactionInput(
    @NotNull(message = "Choose a date.")
    LocalDate date,
    @NotBlank(message = "Describe what this was.")
    @Size(max = 255, message = "Use 255 characters or fewer.")
    String description,
    @NotNull(message = "Enter an amount.")
    @Positive(message = "Enter an amount greater than zero. Choose Expense or Income for the direction.")
    @Digits(integer = 13, fraction = 4, message = "Use up to 13 digits before the decimal point and 4 after.")
    BigDecimal amount,
    @NotNull
    TransactionType type,
    TransactionCategory category
) {}

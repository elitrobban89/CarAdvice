package com.caradvice.model;

/** @author Robert Andersson Kopler */
public record EvSpecDto(
        int wltpKm,
        int summerKm,
        int winterKm,
        int daysPerCharge,
        String daysLabel,
        double batteryKwh,
        int maxDcKw,
        double maxAcKw,
        int priceKr,
        String valueLabel,
        String carType,
        String chemistry
) {}
